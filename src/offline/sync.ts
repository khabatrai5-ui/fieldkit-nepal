import { supabase } from "@/integrations/supabase/client";

import { db, scopeKey, type Op, type Problem, type Scope, type SurveyRow } from "./db";
import { problemsToUpload } from "./problems";

type ApplyResult = {
  status?: string;
  server_version?: number;
  message?: string;
  remote?: SurveyRow;
} | null;
type RpcResult = { data: unknown; error: { message: string } | null };
// The two sync functions take and return JSON; a narrow signature keeps the queue types ours.
const rpc = (fn: "sync_apply" | "sync_pull", args: object): Promise<RpcResult> =>
  (supabase.rpc as unknown as (f: string, a: object) => PromiseLike<RpcResult>).call(
    supabase,
    fn,
    args,
  ) as Promise<RpcResult>;

async function push(s: Scope): Promise<void> {
  const blocked = new Set<string>();
  const ids = await db().queue.where("[user_id+workspace_id]").equals(scopeKey(s)).primaryKeys();
  for (const seq of ids) {
    const op = await db().transaction("rw", db().queue, async (): Promise<Op | undefined> => {
      const o = await db().queue.get(seq);
      if (!o || blocked.has(o.record_id)) return undefined;
      // Sample rows are never queued; drop one if it ever appears.
      if (o.payload.sample) {
        await db().queue.delete(seq);
        return undefined;
      }
      if (o.status !== "pending" || o.next_retry_at > Date.now()) {
        blocked.add(o.record_id);
        return undefined;
      }
      await db().queue.update(seq, { attempt_count: o.attempt_count + 1 });
      return { ...o, attempt_count: o.attempt_count + 1 };
    });
    if (!op) continue;
    let res: RpcResult;
    try {
      res = await rpc("sync_apply", { op });
    } catch (e) {
      res = { data: null, error: { message: e instanceof Error ? e.message : "Network error" } };
    }
    const data = res.data as ApplyResult;
    await db().transaction("rw", db().queue, db().surveys, db().conflicts, async () => {
      if (data?.status === "success" || data?.status === "duplicate_already_processed") {
        await db().queue.delete(seq);
        await db().surveys.update(op.record_id, { server_version: data.server_version ?? null });
        await db()
          .queue.where("record_id")
          .equals(op.record_id)
          .modify({ base_server_version: data.server_version ?? null });
        return;
      }
      blocked.add(op.record_id);
      if (data?.status === "conflict" && data.remote) {
        await db().conflicts.put({ ...s, id: op.record_id, remote: data.remote });
        await db().queue.update(seq, { status: "conflict" });
        return;
      }
      const permanent =
        data?.status === "validation_error" ||
        data?.status === "unauthorized" ||
        op.attempt_count >= 8;
      await db().queue.update(seq, {
        status: permanent ? "failed" : "pending",
        last_error: data?.message ?? data?.status ?? res.error?.message ?? "Sync failed",
        next_retry_at: Date.now() + Math.min(2 ** op.attempt_count * 1000, 300000),
      });
    });
  }
}

async function pull(s: Scope): Promise<void> {
  const k = "cursor:" + scopeKey(s).join(":");
  for (;;) {
    const since = Number((await db().meta.get(k))?.value ?? 0);
    const { data, error } = await rpc("sync_pull", { ws: s.workspace_id, since });
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as (SurveyRow & { change_seq: number })[];
    const last = rows.at(-1);
    if (!last) return;
    await db().transaction("rw", db().surveys, db().queue, db().meta, async () => {
      for (const r of rows) {
        // Local changes still waiting to upload win until they are sent.
        if (!(await db().queue.where("record_id").equals(r.id).count())) {
          await db().surveys.put({ ...r, ...s });
        }
      }
      await db().meta.put({ key: k, value: last.change_seq });
    });
  }
}

async function syncProblems(s: Scope): Promise<void> {
  for (const p of await problemsToUpload(s)) {
    const { error } = await supabase.from("problems").upsert({
      id: p.id,
      workspace_id: p.workspace_id,
      created_by: p.user_id,
      village: p.village,
      category: p.category,
      description: p.description,
      status: p.status,
      urgency: p.urgency,
      deleted: p.deleted,
      created_at: p.created_at,
    });
    if (error) throw new Error(error.message);
    // Only clear the flag if the row was not changed again while uploading.
    await db()
      .problems.where("id")
      .equals(p.id)
      .and((x) => x.status === p.status && x.deleted === p.deleted)
      .modify({ dirty: false, synced: true });
    await db().problems.update(p.id, { synced: true });
  }
  const { data, error } = await supabase
    .from("problems")
    .select("id, village, category, description, status, urgency, deleted, created_at")
    .eq("workspace_id", s.workspace_id)
    .order("created_at", { ascending: false })
    .limit(1000);
  if (error) throw new Error(error.message);
  for (const r of data) {
    const local = await db().problems.get(r.id);
    if (local?.dirty) continue;
    const row: Problem = {
      ...s,
      id: r.id,
      village: r.village,
      category: r.category,
      description: r.description,
      status: r.status === "solved" ? "solved" : "open",
      urgency: r.urgency === "high" || r.urgency === "low" ? r.urgency : "medium",
      deleted: r.deleted,
      created_at: r.created_at,
      dirty: false,
      synced: true,
    };
    await db().problems.put(row);
  }
}

async function run(s: Scope): Promise<void> {
  await push(s);
  await pull(s);
  await syncProblems(s);
}

// One sync at a time across tabs.
export function syncNow(s: Scope): Promise<void> {
  if (typeof navigator !== "undefined" && "locks" in navigator) {
    return navigator.locks.request("fk-sync", () => run(s));
  }
  return run(s);
}

export function retryFailed(s: Scope): Promise<number> {
  return db()
    .queue.where("[user_id+workspace_id]")
    .equals(scopeKey(s))
    .filter((o) => o.status === "failed")
    .modify({ status: "pending", attempt_count: 1, next_retry_at: 0 });
}

export function resolveConflict(s: Scope, id: string, keep: "local" | "server"): Promise<void> {
  return db().transaction("rw", db().surveys, db().queue, db().conflicts, async () => {
    const c = await db().conflicts.get(id);
    if (!c || c.user_id !== s.user_id) return;
    const ops = await db().queue.where("record_id").equals(id).toArray();
    const last = ops.at(-1);
    await db().queue.where("record_id").equals(id).delete();
    if (keep === "server" || !last) {
      await db().surveys.put({ ...c.remote, ...s });
    } else {
      const { seq: _seq, ...rest } = last;
      await db().queue.add({
        ...rest,
        operation_id: crypto.randomUUID(),
        status: "pending",
        attempt_count: 0,
        next_retry_at: 0,
        operation_type: last.operation_type === "DELETE" ? "DELETE" : "UPDATE",
        base_server_version: c.remote.server_version ?? null,
      });
    }
    await db().conflicts.delete(id);
  });
}
