import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import { Bars, distribution, Loading, PageTitle, Panel, Pick, rankNeeds, SampleBanner, yesNo } from "@/components/fieldkit/bits";
import { exportCsv } from "@/components/fieldkit/exports";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/head";
import { daysAgo, useFieldkit, type RecordRow } from "@/offline/hooks";

export const Route = createFileRoute("/insights")({
  head: () => pageHead("Insights", "Simple charts of household size, water, electricity, access and needs."),
  component: Insights,
});

const RANGES: Record<string, number> = { "Last 7 days": 7, "Last 30 days": 30, "Last year": 365 };
const CHARTS: [title: string, get: (r: RecordRow) => string][] = [
  ["Drinking water", (r) => r.drinking_water_source],
  ["Electricity", (r) => r.electricity_available],
  ["Toilet", (r) => yesNo(r.toilet_available)],
  ["School access", (r) => r.school_accessibility],
  ["Healthcare access", (r) => r.healthcare_accessibility],
  ["Road access", (r) => r.road_accessibility],
  ["Main occupation", (r) => r.primary_occupation],
  ["Family size", (r) => (r.household_size <= 3 ? "1–3" : r.household_size <= 5 ? "4–5" : "6+")],
];

function Insights() {
  const { ready, records, hasSamples } = useFieldkit();
  const [range, setRange] = useState("Last 30 days");
  const [village, setVillage] = useState("");
  if (!ready) return <Loading />;

  const from = daysAgo((RANGES[range] ?? 30) - 1);
  const villages = [...new Set(records.map((r) => r.village_name))].sort();
  const list = records.filter((r) => r.date >= from && (!village || r.village_name === village));

  return (
    <>
      <PageTitle title="Insights">
        <span className="text-sm text-muted-foreground">{list.length} households</span>
      </PageTitle>
      <SampleBanner show={hasSamples} />
      <div className="no-print mb-4 grid grid-cols-2 gap-2 sm:flex">
        <Pick label="Village" value={village} onChange={setVillage} options={villages} all="All villages" className="sm:w-44" />
        <Pick label="Date range" value={range} onChange={setRange} options={Object.keys(RANGES)} className="sm:w-40" />
        <Button variant="outline" className="h-10" onClick={() => window.print()}>
          Print
        </Button>
        <Button variant="outline" className="h-10" disabled={!list.length} onClick={() => void exportCsv(list)}>
          Export CSV
        </Button>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Panel title="Needs ranking">
          <Bars rows={rankNeeds(list)} total={list.length} />
        </Panel>
        {CHARTS.map(([title, get]) => (
          <Panel key={title} title={title}>
            <Bars rows={distribution(list, get)} total={list.length} />
          </Panel>
        ))}
      </div>
    </>
  );
}
