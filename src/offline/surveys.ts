import { z } from "zod";

import { db, deviceId, newId, scopeKey, type Op, type Scope, type SurveyRow } from "./db";
import { LEVELS, NEEDS, POWER, WATER } from "./options";

const level = z.enum(LEVELS);
const text = z.string().trim().min(1, "Required").max(120);

export const surveySchema = z
  .object({
    household_code: text,
    municipality: text,
    village_name: text,
    village_id: z.string().uuid().nullish(),
    ward_number: z.coerce.number().int().positive(),
    household_size: z.coerce.number().int().positive(),
    drinking_water_source: z.enum(WATER),
    electricity_available: z.enum(POWER),
    toilet_available: z.boolean(),
    internet_available: level,
    road_accessibility: level,
    school_accessibility: level,
    school_age_children: z.coerce.number().int().min(0),
    healthcare_accessibility: level,
    nearest_healthcare_type: text,
    primary_occupation: text,
    agriculture_available: z.boolean(),
    livestock_available: z.boolean(),
    income_category: text,
    additional_notes: z.string().max(1000).default(""),
    consent_confirmed: z.literal(true),
    medical_accessibility: level.nullish(),
    needs: z.array(z.enum(NEEDS)).min(1),
  })
  .refine((s) => s.school_age_children <= s.household_size, {
    path: ["school_age_children"],
    message: "Exceeds household size",
  });

export type SurveyData = z.infer<typeof surveySchema>;

async function enqueue(row: SurveyRow, kind: Op["operation_type"]): Promise<void> {
  let type = kind;
  const prev = await db().queue.where("record_id").equals(row.id).last();
  if (prev?.status === "conflict") throw new Error("Resolve the sync conflict first");
  let base: number | null = row.server_version ?? null;
  // An operation that was never sent, or was rejected, can be replaced safely.
  if (prev && prev.seq !== undefined && (prev.attempt_count === 0 || prev.status === "failed")) {
    await db().queue.delete(prev.seq);
    base = prev.base_server_version;
    if (prev.operation_type === "CREATE") {
      if (type === "DELETE") return;
      type = "CREATE";
    }
  }
  await db().queue.add({
    user_id: row.user_id,
    workspace_id: row.workspace_id,
    operation_id: newId(),
    record_id: row.id,
    device_id: deviceId(),
    operation_type: type,
    payload: row,
    base_server_version: base,
    attempt_count: 0,
    status: "pending",
    next_retry_at: 0,
  });
}

function own(s: Scope, r: SurveyRow | undefined): SurveyRow {
  if (!r || r.user_id !== s.user_id || r.workspace_id !== s.workspace_id) {
    throw new Error("Record not found");
  }
  return r;
}

export function submitSurvey(
  s: Scope,
  input: unknown,
  id: string = newId(),
  opts: { sample?: boolean; createdAt?: string } = {},
): Promise<SurveyRow> {
  return db().transaction("rw", db().surveys, db().queue, async () => {
    const data = surveySchema.parse({
      household_code: "HH-" + id.slice(0, 8).toUpperCase(),
      ...(input as object),
    });
    const found = await db().surveys.get(id);
    const old = found ? own(s, found) : undefined;
    const now = new Date().toISOString();
    const sample = opts.sample === true || old?.sample === true;
    const row: SurveyRow = {
      ...old,
      ...data,
      ...s,
      id,
      status: "submitted",
      created_at: old?.created_at ?? opts.createdAt ?? now,
      updated_at: now,
      client_updated_at: now,
      ...(sample ? { sample: true } : {}),
    };
    await db().surveys.put(row);
    // Sample rows are never queued, so they can never reach the cloud.
    if (!sample) await enqueue(row, old ? "UPDATE" : "CREATE");
    return row;
  });
}

export function deleteSurvey(s: Scope, id: string): Promise<void> {
  return db().transaction("rw", db().surveys, db().queue, async () => {
    const row = own(s, await db().surveys.get(id));
    if (row.sample) {
      await db().surveys.delete(id);
      return;
    }
    const gone: SurveyRow = { ...row, deleted_at: new Date().toISOString() };
    await db().surveys.put(gone);
    await enqueue(gone, "DELETE");
  });
}

export async function listSurveys(s: Scope): Promise<SurveyRow[]> {
  const rows = await db().surveys.where("[user_id+workspace_id]").equals(scopeKey(s)).toArray();
  return rows.filter((r) => !r.deleted_at);
}
