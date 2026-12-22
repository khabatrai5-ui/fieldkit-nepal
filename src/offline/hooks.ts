import { useLiveQuery } from "dexie-react-hooks";
import { useMemo, useSyncExternalStore } from "react";

import { db, scopeKey, type Conflict, type Op, type Problem, type Scope, type SurveyRow } from "./db";
import { listProblems } from "./problems";
import { isLocal, useScope } from "./scope";
import { listSurveys } from "./surveys";

export type SyncTag = "Sample" | "Synced" | "Pending" | "Failed" | "On device";
export type RecordRow = SurveyRow & { sync: SyncTag; date: string };

export const dayKey = (d: Date): string => d.toLocaleDateString("en-CA");
export const daysAgo = (n: number): string => dayKey(new Date(Date.now() - n * 864e5));

export function problemTag(p: Problem, local: boolean): SyncTag {
  if (p.sample) return "Sample";
  if (local) return "On device";
  return p.dirty ? "Pending" : "Synced";
}

export type Fieldkit = {
  scope: Scope;
  local: boolean;
  ready: boolean;
  records: RecordRow[];
  problems: Problem[];
  ops: Op[];
  conflicts: Conflict[];
  hasSamples: boolean;
};

// Live view of this device's data: re-renders whenever IndexedDB changes.
export function useFieldkit(): Fieldkit {
  const scope = useScope();
  const key = scopeKey(scope);
  const deps = [scope.user_id, scope.workspace_id];
  const surveys = useLiveQuery(() => listSurveys(scope), deps);
  const problems = useLiveQuery(() => listProblems(scope), deps);
  const ops = useLiveQuery(
    () => db().queue.where("[user_id+workspace_id]").equals(key).toArray(),
    deps,
  );
  const conflicts = useLiveQuery(
    () => db().conflicts.where("[user_id+workspace_id]").equals(key).toArray(),
    deps,
  );
  const local = isLocal(scope);

  const records = useMemo<RecordRow[]>(() => {
    if (!surveys) return [];
    return surveys
      .map((r) => {
        const mine = (ops ?? []).filter((o) => o.record_id === r.id);
        const sync: SyncTag = r.sample
          ? "Sample"
          : local
            ? "On device"
            : mine.some((o) => o.status !== "pending")
              ? "Failed"
              : mine.length
                ? "Pending"
                : "Synced";
        return { ...r, sync, date: dayKey(new Date(r.created_at)) };
      })
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }, [surveys, ops, local]);

  return {
    scope,
    local,
    ready: surveys !== undefined && problems !== undefined,
    records,
    problems: problems ?? [],
    ops: ops ?? [],
    conflicts: conflicts ?? [],
    hasSamples: records.some((r) => r.sample) || (problems ?? []).some((p) => p.sample),
  };
}

function subscribeOnline(l: () => void): () => void {
  window.addEventListener("online", l);
  window.addEventListener("offline", l);
  return () => {
    window.removeEventListener("online", l);
    window.removeEventListener("offline", l);
  };
}
export function useOnline(): boolean {
  return useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );
}
