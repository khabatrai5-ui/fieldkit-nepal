import { deliverFile, toCsv } from "@/lib/download";
import type { RecordRow } from "@/offline/hooks";
import { FIELDS } from "@/offline/options";

export function exportCsv(rows: RecordRow[]): Promise<void> {
  const head = ["household_code", "date", "sync", ...FIELDS.map((f) => f.key), "needs", "additional_notes"];
  const body = rows.map((r) => [
    r.household_code,
    r.date,
    r.sync,
    ...FIELDS.map((f) => {
      const v = r[f.key];
      return typeof v === "boolean" ? (v ? "Yes" : "No") : v;
    }),
    r.needs.join("; "),
    r.additional_notes,
  ]);
  return deliverFile(toCsv([head, ...body]), "fieldkit-records.csv");
}
