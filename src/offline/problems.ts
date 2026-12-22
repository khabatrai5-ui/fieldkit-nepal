import { z } from "zod";

import { db, newId, scopeKey, type Problem, type Scope } from "./db";
import { NEEDS } from "./options";

export const problemSchema = z.object({
  village: z.string().trim().min(1, "Enter the village").max(80),
  category: z.enum(NEEDS, { message: "Choose a category" }),
  description: z.string().trim().min(1, "Describe the problem").max(500),
  urgency: z.enum(["low", "medium", "high"]).default("medium"),
});

export async function listProblems(s: Scope): Promise<Problem[]> {
  const rows = await db().problems.where("[user_id+workspace_id]").equals(scopeKey(s)).toArray();
  return rows.filter((p) => !p.deleted).sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function addProblem(
  s: Scope,
  input: unknown,
  opts: { sample?: boolean } = {},
): Promise<Problem> {
  const data = problemSchema.parse(input);
  const sample = opts.sample === true;
  const row: Problem = {
    ...data,
    ...s,
    id: newId(),
    urgency: data.urgency,
    status: "open",
    deleted: false,
    created_at: new Date().toISOString(),
    dirty: !sample,
    synced: false,
    ...(sample ? { sample: true } : {}),
  };
  await db().problems.put(row);
  return row;
}

async function mine(s: Scope, id: string): Promise<Problem> {
  const p = await db().problems.get(id);
  if (!p || p.user_id !== s.user_id || p.workspace_id !== s.workspace_id) {
    throw new Error("Problem not found");
  }
  return p;
}

export async function setProblemStatus(s: Scope, id: string, status: Problem["status"]): Promise<void> {
  const p = await mine(s, id);
  await db().problems.put({ ...p, status, dirty: !p.sample });
}

export async function deleteProblem(s: Scope, id: string): Promise<void> {
  const p = await mine(s, id);
  // Nothing in the cloud to update: remove it outright.
  if (p.sample || !p.synced) await db().problems.delete(id);
  else await db().problems.put({ ...p, deleted: true, dirty: true });
}

// What may be uploaded: changed rows of this account, never sample rows.
export async function problemsToUpload(s: Scope): Promise<Problem[]> {
  const rows = await db().problems.where("[user_id+workspace_id]").equals(scopeKey(s)).toArray();
  return rows.filter((p) => p.dirty && !p.sample);
}
