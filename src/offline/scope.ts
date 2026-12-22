import { useSyncExternalStore } from "react";

import { LOCAL, type Scope } from "./db";

// Which account's records this device shows. Kept in localStorage so the app
// still knows it when it starts without internet.
const KEY = "fk_scope";
let current: Scope | null = null;
const listeners = new Set<() => void>();

function read(): Scope {
  if (current) return current;
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<Scope> | null;
    current =
      raw && typeof raw.user_id === "string" && typeof raw.workspace_id === "string"
        ? { user_id: raw.user_id, workspace_id: raw.workspace_id }
        : LOCAL;
  } catch {
    current = LOCAL;
  }
  return current;
}

export function getScope(): Scope {
  return typeof window === "undefined" ? LOCAL : read();
}

export function setScope(s: Scope): void {
  current = s.user_id === "local" ? LOCAL : s;
  if (current === LOCAL) localStorage.removeItem(KEY);
  else localStorage.setItem(KEY, JSON.stringify(current));
  listeners.forEach((l) => l());
}

function subscribe(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useScope(): Scope {
  return useSyncExternalStore(subscribe, read, () => LOCAL);
}

export const isLocal = (s: Scope): boolean => s.user_id === "local";
