export const LEVELS = ["Good", "Limited", "Poor"] as const;
export const WATER = ["Piped tap", "Public tap", "Well", "Spring", "River"] as const;
export const POWER = ["Reliable", "Intermittent", "None"] as const;
export const YES_NO = ["Yes", "No"] as const;
export const NEEDS = [
  "Drinking Water",
  "Road Infrastructure",
  "Healthcare",
  "Education",
  "Electricity",
  "Sanitation",
  "Employment",
  "Other",
] as const;
export const FACILITIES = ["Health post", "Primary health centre", "District hospital"] as const;
export const JOBS = ["Agriculture", "Daily wage", "Business", "Service", "Remittance"] as const;
export const INCOMES = ["Farm", "Wage", "Salary", "Trade", "Remittance"] as const;
export const STEPS = ["Household", "Facilities", "Education & health", "Livelihood", "Needs"] as const;

export type FieldKey =
  | "municipality"
  | "village_name"
  | "consent_confirmed"
  | "ward_number"
  | "household_size"
  | "drinking_water_source"
  | "electricity_available"
  | "toilet_available"
  | "internet_available"
  | "road_accessibility"
  | "school_accessibility"
  | "school_age_children"
  | "healthcare_accessibility"
  | "nearest_healthcare_type"
  | "medical_accessibility"
  | "primary_occupation"
  | "agriculture_available"
  | "livestock_available"
  | "income_category";

export type FieldDef = {
  key: FieldKey;
  label: string;
  step: number;
  kind: "text" | "number" | "choice" | "select";
  options: readonly string[];
};

const f = (
  key: FieldKey,
  label: string,
  step: number,
  kind: FieldDef["kind"],
  options: readonly string[] = [],
): FieldDef => ({ key, label, step, kind, options });

export const FIELDS: FieldDef[] = [
  f("municipality", "Municipality", 0, "text"),
  f("village_name", "Village", 0, "text"),
  f("ward_number", "Ward", 0, "number"),
  f("household_size", "Family members", 0, "number"),
  f("consent_confirmed", "Household consent given", 0, "choice", ["Yes"]),
  f("drinking_water_source", "Drinking water", 1, "select", WATER),
  f("electricity_available", "Electricity", 1, "choice", POWER),
  f("toilet_available", "Toilet", 1, "choice", YES_NO),
  f("internet_available", "Internet", 1, "choice", LEVELS),
  f("road_accessibility", "Road access", 1, "choice", LEVELS),
  f("school_accessibility", "School access", 2, "choice", LEVELS),
  f("school_age_children", "School-age children", 2, "number"),
  f("healthcare_accessibility", "Healthcare access", 2, "choice", LEVELS),
  f("nearest_healthcare_type", "Nearest health facility", 2, "select", FACILITIES),
  f("medical_accessibility", "Medical services", 2, "choice", LEVELS),
  f("primary_occupation", "Main occupation", 3, "select", JOBS),
  f("agriculture_available", "Farming", 3, "choice", YES_NO),
  f("livestock_available", "Livestock", 3, "choice", YES_NO),
  f("income_category", "Main income", 3, "select", INCOMES),
];

export const BOOL_KEYS: readonly FieldKey[] = [
  "consent_confirmed",
  "toilet_available",
  "agriculture_available",
  "livestock_available",
];
