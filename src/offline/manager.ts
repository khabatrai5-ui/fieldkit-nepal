import { useSyncExternalStore } from "react";

import { supabase } from "@/integrations/supabase/client";

import { db, LOCAL, scopeKey, type Scope } from "./db";
import { getScope, isLocal, setScope } from "./scope";
import { submitSurvey } from "./surveys";
import { syncNow } from "./sync";

export type SyncState = {
  status: "idle" | "syncing" | "error";
  lastSyncedAt: number | null;
  error: string | null;
};
let state: SyncState = { status: "idle", lastSyncedAt: null, error: null };
const listeners = new Set<() => void>();
const set = (next: Partial<SyncState>): void => {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void): (() => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const SERVER_STATE: SyncState = { status: "idle", lastSyncedAt: null, error: null };
export const useSyncState = (): SyncState =>
  useSyncExternalStore(
    subscribe,
    () => state,
    () => SERVER_STATE,
  );

let running: Promise<void> | null = null;
// Uploads queued changes and downloads new ones. Does nothing without an account or a connection.
export function runSync(): Promise<void> {
  const s = getScope();
  if (isLocal(s) || !navigator.onLine) return Promise.resolve();
  running ??= (async () => {
    set({ status: "syncing", error: null });
    try {
      await syncNow(s);
      set({ status: "idle", lastSyncedAt: Date.now() });
    } catch (e) {
      set({ status: "error", error: e instanceof Error ? e.message : "Sync failed" });
    } finally {
      running = null;
    }
  })();
  return running;
}

let timer: ReturnType<typeof setTimeout> | undefined;
// Call after any local change: syncs shortly after, if possible.
export function requestSync(): void {
  clearTimeout(timer);
  timer = setTimeout(() => void runSync(), 1200);
}

let signedOutUser: string | null = null;
export function signedOut(): void {
  const s = getScope();
  signedOutUser = isLocal(s) ? null : s.user_id;
  setScope(LOCAL);
  set({ status: "idle", error: null, lastSyncedAt: null });
}

let adopting: Promise<void> | null = null;
// Links this device to the signed-in account: finds or creates its workspace, then
// moves records collected before sign-in into it. Sample rows are not moved.
export function adoptAccount(userId: string): Promise<void> {
  if (userId === signedOutUser || getScope().user_id === userId || !navigator.onLine) {
    return Promise.resolve();
  }
  adopting ??= (async () => {
    try {
      const made = await supabase.rpc("create_workspace", { p_name: "My workspace" });
      if (made.error || typeof made.data !== "string") {
        throw new Error(made.error?.message ?? "Could not open your workspace");
      }
      const target: Scope = { user_id: userId, workspace_id: made.data };
      const local = await db().surveys.where("[user_id+workspace_id]").equals(scopeKey(LOCAL)).toArray();
      for (const row of local) {
        if (row.sample || row.deleted_at) continue;
        await db().transaction("rw", db().surveys, db().queue, async () => {
          await db().queue.where("record_id").equals(row.id).delete();
          await db().surveys.delete(row.id);
          const { server_version: _v, ...rest } = row;
          await submitSurvey(target, rest, row.id, { createdAt: row.created_at });
        });
      }
      await db()
        .problems.where("[user_id+workspace_id]")
        .equals(scopeKey(LOCAL))
        .filter((p) => !p.sample)
        .modify({ ...target, dirty: true });
      // Sample rows follow along so they stay visible, still marked sample and never queued.
      await db().surveys.filter((r) => r.sample === true).modify({ ...target });
      await db().problems.filter((p) => p.sample === true).modify({ ...target, dirty: false });
      signedOutUser = null;
      setScope(target);
      await runSync();
    } catch (e) {
      set({ status: "error", error: e instanceof Error ? e.message : "Could not open your workspace" });
    } finally {
      adopting = null;
    }
  })();
  return adopting;
}
