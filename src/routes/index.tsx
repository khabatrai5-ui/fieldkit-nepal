import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";

import {
  ActivityChart,
  Bars,
  Loading,
  PageTitle,
  Panel,
  Pick,
  rankNeeds,
  SampleBanner,
  Stats,
  Tag,
} from "@/components/fieldkit/bits";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/head";
import { daysAgo, useFieldkit } from "@/offline/hooks";
import { addSamples } from "@/offline/samples";

export const Route = createFileRoute("/")({
  head: () => pageHead("FIELDKIT", "Offline-first household survey app for field teams in rural Nepal."),
  component: Overview,
});

const RANGES: Record<string, number> = { "Last 7 days": 7, "Last 30 days": 30, "Last year": 365 };

function Overview() {
  const { ready, records, problems, ops, scope, local, hasSamples } = useFieldkit();
  const [range, setRange] = useState("Last 30 days");
  if (!ready) return <Loading />;

  const from = daysAgo((RANGES[range] ?? 30) - 1);
  const list = records.filter((r) => r.date >= from);
  const waiting = local
    ? records.filter((r) => !r.sample).length
    : ops.length + problems.filter((p) => p.dirty && !p.sample).length;

  return (
    <>
      <PageTitle title="Overview">
        <Pick label="Date range" value={range} onChange={setRange} options={Object.keys(RANGES)} className="w-40" />
        <Button asChild className="h-10">
          <Link to="/survey">New survey</Link>
        </Button>
      </PageTitle>
      <SampleBanner show={hasSamples} />
      {records.length === 0 ? (
        <Panel>
          <p className="text-sm">No surveys yet.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button asChild>
              <Link to="/survey">Start a survey</Link>
            </Button>
            <Button variant="outline" onClick={() => void addSamples(scope)}>
              Add sample data
            </Button>
          </div>
        </Panel>
      ) : (
        <>
          <Stats
            items={[
              ["Households", list.length],
              ["People", list.reduce((a, r) => a + r.household_size, 0)],
              ["Villages", new Set(list.map((r) => r.village_name)).size],
              [local ? "Not yet in the cloud" : "Waiting to sync", waiting],
            ]}
          />
          <div className="grid gap-4 md:grid-cols-2">
            <Panel title="Surveys per day">
              <ActivityChart records={records} />
            </Panel>
            <Panel title="Top needs">
              <Bars rows={rankNeeds(list).slice(0, 5)} total={list.length} />
            </Panel>
          </div>
          <Panel
            title="Recent surveys"
            className="mt-4"
            action={
              <Link to="/records" className="text-xs font-medium text-emerald hover:underline">
                All records
              </Link>
            }
          >
            <ul className="divide-y">
              {records.slice(0, 5).map((r) => (
                <li key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2 text-sm">
                  <div className="min-w-0">
                    <div className="truncate font-medium">{r.household_code}</div>
                    <div className="truncate text-xs text-muted-foreground">
                      {r.village_name} · Ward {r.ward_number} · {r.date}
                    </div>
                  </div>
                  <Tag kind={r.sync} />
                </li>
              ))}
            </ul>
          </Panel>
        </>
      )}
    </>
  );
}
