import { db, type Scope } from "./db";
import { LEVELS, NEEDS, POWER, WATER } from "./options";
import { addProblem } from "./problems";
import { submitSurvey } from "./surveys";

const pick = <T,>(list: readonly T[], i: number): T => list[i % list.length] as T;
const PLACES = [
  { district: "Gorkha", municipality: "Aarughat Rural Municipality", villages: ["Kanchanpur", "Palungtar"] },
  { district: "Sindhupalchok", municipality: "Melamchi Municipality", villages: ["Thuladobhan", "Talamarang"] },
  { district: "Nuwakot", municipality: "Bidur Municipality", villages: ["Kakani", "Belkot"] },
] as const;
const JOBS = ["Agriculture", "Daily wage", "Business"] as const;

// Adds labelled sample rows on this device only. They carry sample: true, are never
// queued for sync, and are removed again by removeSamples().
export async function addSamples(s: Scope): Promise<void> {
  await removeSamples();
  for (let i = 0; i < 16; i++) {
    const place = PLACES[i % PLACES.length];
    await submitSurvey(
      s,
      {
        household_code: "SAMPLE-" + (101 + i),
        municipality: place.municipality,
        village_name: pick(place.villages, Math.floor(i / PLACES.length)),
        ward_number: 1 + (i % 5),
        household_size: 3 + (i % 5),
        drinking_water_source: pick(WATER, i),
        electricity_available: pick(POWER, i),
        toilet_available: i % 4 > 0,
        internet_available: pick(LEVELS, i),
        road_accessibility: pick(LEVELS, i + 1),
        school_accessibility: pick(LEVELS, i + 2),
        school_age_children: i % 3,
        healthcare_accessibility: pick(LEVELS, i),
        medical_accessibility: pick(LEVELS, i + 1),
        nearest_healthcare_type: "Health post",
        primary_occupation: pick(JOBS, i),
        agriculture_available: true,
        livestock_available: i % 2 === 0,
        income_category: "Farm",
        consent_confirmed: true,
        needs: [pick(NEEDS.slice(0, 6), i), pick(NEEDS.slice(0, 6), i + 2)],
      },
      undefined,
      { sample: true, createdAt: new Date(Date.now() - (i % 7) * 864e5).toISOString() },
    );
  }
  const problems = [
    ["Kanchanpur", "Drinking Water", "Main tap has been dry for a week", "high"],
    ["Thuladobhan", "Road Infrastructure", "Landslide blocks the school road", "high"],
    ["Belkot", "Healthcare", "Health post has no medicine stock", "medium"],
    ["Kakani", "Sanitation", "Open dump near the primary school", "low"],
  ] as const;
  for (const [village, category, description, urgency] of problems) {
    await addProblem(s, { village, category, description, urgency }, { sample: true });
  }
}

export async function removeSamples(): Promise<number> {
  const surveys = await db().surveys.filter((r) => r.sample === true).primaryKeys();
  const problems = await db().problems.filter((p) => p.sample === true).primaryKeys();
  await db().surveys.bulkDelete(surveys);
  await db().problems.bulkDelete(problems);
  return surveys.length + problems.length;
}

// First visit on a device: show sample rows so the screens are not empty.
export async function seedOnce(s: Scope): Promise<void> {
  if ((await db().meta.get("seeded"))?.value) return;
  await db().meta.put({ key: "seeded", value: true });
  if ((await db().surveys.count()) === 0) await addSamples(s);
}
