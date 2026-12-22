import Dexie, { type Table } from "dexie";

import type { SurveyData } from "./surveys";

export type Scope = { user_id: string; workspace_id: string };
export const LOCAL: Scope = { user_id: "local", workspace_id: "local" };

export interface SurveyRow extends SurveyData, Scope {
  id: string;
  status: "submitted";
  created_at: string;
  updated_at: string;
  client_updated_at: string;
  server_version?: number | null;
  deleted_at?: string | null;
  // Sample rows stay on this device: they are never queued or uploaded.
  sample?: boolean;
}

export interface Op extends Scope {
  seq?: number;
  operation_id: string;
  record_id: string;
  device_id: string;
  operation_type: "CREATE" | "UPDATE" | "DELETE";
  payload: SurveyRow;
  base_server_version: number | null;
  attempt_count: number;
  status: "pending" | "failed" | "conflict";
  last_error?: string;
  next_retry_at: number;
}

export interface Conflict extends Scope {
  id: string;
  remote: SurveyRow;
}

export interface Problem extends Scope {
  id: string;
  village: string;
  category: string;
  description: string;
  urgency: "low" | "medium" | "high";
  status: "open" | "solved";
  deleted: boolean;
  created_at: string;
  // dirty: changed here and not yet uploaded. synced: the cloud has a copy.
  dirty: boolean;
  synced: boolean;
  sample?: boolean;
}

class FieldkitDB extends Dexie {
  surveys!: Table<SurveyRow, string>;
  queue!: Table<Op, number>;
  conflicts!: Table<Conflict, string>;
  problems!: Table<Problem, string>;
  meta!: Table<{ key: string; value: unknown }, string>;

  constructor() {
    super("FIELDKIT_LOCAL_DB");
    this.version(2).stores({
      surveys: "id,[user_id+workspace_id]",
      queue: "++seq,record_id,[user_id+workspace_id]",
      conflicts: "id,[user_id+workspace_id]",
      problems: "id,[user_id+workspace_id]",
      meta: "key",
    });
  }
}

let instance: FieldkitDB | null = null;
// Created on first use so nothing touches IndexedDB while the page renders on the server.
export function db(): FieldkitDB {
  instance ??= new FieldkitDB();
  return instance;
}

export const scopeKey = (s: Scope): [string, string] => [s.user_id, s.workspace_id];

export function newId(): string {
  return crypto.randomUUID();
}

export function deviceId(): string {
  let id = localStorage.getItem("fk_device");
  if (!id) {
    id = newId();
    localStorage.setItem("fk_device", id);
  }
  return id;
}
