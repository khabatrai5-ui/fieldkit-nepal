import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { db } from "@/offline/db";
import { addProblem, deleteProblem, listProblems, problemsToUpload, setProblemStatus } from "@/offline/problems";
import { addSamples, removeSamples } from "@/offline/samples";
import { deleteSurvey, listSurveys, submitSurvey } from "@/offline/surveys";

const s = { user_id: "u", workspace_id: "w" };
const input = {
  municipality: "M",
  village_name: "V",
  ward_number: "1",
  household_size: "4",
  drinking_water_source: "Well",
  electricity_available: "None",
  toilet_available: true,
  internet_available: "Poor",
  road_accessibility: "Poor",
  school_accessibility: "Good",
  school_age_children: "1",
  healthcare_accessibility: "Good",
  nearest_healthcare_type: "Health post",
  primary_occupation: "Business",
  agriculture_available: true,
  livestock_available: false,
  income_category: "Trade",
  consent_confirmed: true,
  needs: ["Education"],
};

beforeEach(async () => {
  await Promise.all(db().tables.map((t) => t.clear()));
});

describe("surveys offline", () => {
  it("create, edit, delete keeps the queue consistent", async () => {
    const row = await submitSurvey(s, input);
    await submitSurvey(s, { ...input, household_size: 5 }, row.id);
    const ops = await db().queue.toArray();
    expect(ops.map((o) => [o.operation_type, o.payload.household_size])).toEqual([["CREATE", 5]]);
    expect(await listSurveys({ user_id: "other", workspace_id: "w" })).toEqual([]);
    await deleteSurvey(s, row.id);
    expect(await listSurveys(s)).toEqual([]);
    expect(await db().queue.count()).toBe(0);
  });

  it("rejects a survey without consent", async () => {
    await expect(submitSurvey(s, { ...input, consent_confirmed: false })).rejects.toThrow();
  });

  it("rejects more school-age children than family members", async () => {
    await expect(submitSurvey(s, { ...input, school_age_children: 9 })).rejects.toThrow();
  });
});

describe("sample data", () => {
  it("is marked as sample and never queued for sync", async () => {
    await addSamples(s);
    const rows = await listSurveys(s);
    expect(rows.length).toBe(16);
    expect(rows.every((r) => r.sample === true && r.household_code.startsWith("SAMPLE-"))).toBe(true);
    expect(await db().queue.count()).toBe(0);
    expect(await problemsToUpload(s)).toEqual([]);
  });

  it("stays out of the queue when edited, solved or deleted", async () => {
    await addSamples(s);
    const [row] = await listSurveys(s);
    await submitSurvey(s, { ...row, household_size: 9 }, row!.id);
    const [p] = await listProblems(s);
    await setProblemStatus(s, p!.id, "solved");
    await deleteSurvey(s, row!.id);
    expect(await db().queue.count()).toBe(0);
    expect(await problemsToUpload(s)).toEqual([]);
  });

  it("is removed by the remove button and leaves real records alone", async () => {
    await addSamples(s);
    await submitSurvey(s, input);
    await addProblem(s, { village: "V", category: "Education", description: "No teacher" });
    await removeSamples();
    expect((await listSurveys(s)).map((r) => r.village_name)).toEqual(["V"]);
    expect((await listProblems(s)).map((p) => p.description)).toEqual(["No teacher"]);
  });
});

describe("problems offline", () => {
  it("needs village, category and description", async () => {
    await expect(addProblem(s, { village: " ", category: "Education", description: "x" })).rejects.toThrow();
    await expect(addProblem(s, { village: "V", category: "", description: "x" })).rejects.toThrow();
    await expect(addProblem(s, { village: "V", category: "Education", description: "" })).rejects.toThrow();
  });

  it("can be marked solved, reopened and deleted, and waits for upload", async () => {
    const p = await addProblem(s, { village: "V", category: "Healthcare", description: "No medicine" });
    expect((await problemsToUpload(s)).length).toBe(1);
    await setProblemStatus(s, p.id, "solved");
    expect((await listProblems(s))[0]?.status).toBe("solved");
    await setProblemStatus(s, p.id, "open");
    expect((await listProblems(s))[0]?.status).toBe("open");
    await deleteProblem(s, p.id);
    expect(await listProblems(s)).toEqual([]);
  });

  it("keeps a deleted problem queued when the cloud already has it", async () => {
    const p = await addProblem(s, { village: "V", category: "Healthcare", description: "No medicine" });
    await db().problems.update(p.id, { dirty: false, synced: true });
    await deleteProblem(s, p.id);
    expect(await listProblems(s)).toEqual([]);
    expect((await problemsToUpload(s)).map((x) => x.deleted)).toEqual([true]);
  });
});
