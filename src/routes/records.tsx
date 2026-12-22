import { createFileRoute, Link } from "@tanstack/react-router";
import { Eye, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { Loading, PageTitle, Panel, Pick, SampleBanner, Tag, yesNo } from "@/components/fieldkit/bits";
import { Confirm } from "@/components/fieldkit/Confirm";
import { exportCsv } from "@/components/fieldkit/exports";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { pageHead } from "@/lib/head";
import { useFieldkit, type RecordRow } from "@/offline/hooks";
import { requestSync } from "@/offline/manager";
import { FIELDS, STEPS } from "@/offline/options";
import { deleteSurvey } from "@/offline/surveys";

export const Route = createFileRoute("/records")({
  validateSearch: z.object({
    q: z.string().optional(),
    village: z.string().optional(),
    status: z.string().optional(),
  }),
  head: () => pageHead("Household Records", "Search, review, edit and export collected household surveys."),
  component: Records,
});

function Details({ row, onClose }: { row: RecordRow | null; onClose: () => void }) {
  return (
    <Dialog open={row !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        {row && (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-3">
                {row.household_code} <Tag kind={row.sync} />
              </DialogTitle>
              <DialogDescription>
                {row.village_name} · Ward {row.ward_number} · {row.date}
              </DialogDescription>
            </DialogHeader>
            {STEPS.slice(0, 4).map((name, step) => (
              <div key={name}>
                <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{name}</h3>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                  {FIELDS.filter((f) => f.step === step).map((f) => {
                    const v = row[f.key];
                    return (
                      <div key={f.key} className="contents">
                        <dt className="text-muted-foreground">{f.label}</dt>
                        <dd>{typeof v === "boolean" ? yesNo(v) : (v ?? "—")}</dd>
                      </div>
                    );
                  })}
                </dl>
              </div>
            ))}
            <div>
              <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Needs</h3>
              <p className="text-sm">{row.needs.join(", ")}</p>
              {row.additional_notes && <p className="mt-2 text-sm text-muted-foreground">{row.additional_notes}</p>}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Records() {
  const { ready, records, scope, hasSamples } = useFieldkit();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const [viewing, setViewing] = useState<RecordRow | null>(null);
  if (!ready) return <Loading />;

  const q = (search.q ?? "").toLowerCase();
  const village = search.village ?? "";
  const status = search.status ?? "";
  const villages = [...new Set(records.map((r) => r.village_name))].sort();
  const statuses = [...new Set(records.map((r) => r.sync))];
  const list = records.filter(
    (r) =>
      (!q || (r.household_code + " " + r.village_name + " " + r.municipality).toLowerCase().includes(q)) &&
      (!village || r.village_name === village) &&
      (!status || r.sync === status),
  );
  const set = (patch: { q?: string; village?: string; status?: string }) =>
    void navigate({
      to: ".",
      replace: true,
      search: (prev) => {
        const next = { ...prev, ...patch };
        return {
          ...(next.q ? { q: next.q } : {}),
          ...(next.village ? { village: next.village } : {}),
          ...(next.status ? { status: next.status } : {}),
        };
      },
    });
  const remove = async (r: RecordRow) => {
    try {
      await deleteSurvey(scope, r.id);
      requestSync();
      toast.success("Record deleted");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not delete");
    }
  };

  return (
    <>
      <PageTitle title="Household Records">
        <Button variant="outline" className="h-10" disabled={!list.length} onClick={() => void exportCsv(list)}>
          Export CSV
        </Button>
        <Button asChild className="h-10">
          <Link to="/survey">New survey</Link>
        </Button>
      </PageTitle>
      <SampleBanner show={hasSamples} />
      <div className="mb-4 grid gap-2 sm:grid-cols-[minmax(0,1fr)_11rem_11rem]">
        <Input
          className="h-10 bg-card"
          placeholder="Search ID or village"
          aria-label="Search records"
          value={search.q ?? ""}
          onChange={(e) => set({ q: e.target.value })}
        />
        <Pick label="Village" value={village} onChange={(v) => set({ village: v })} options={villages} all="All villages" />
        <Pick label="Status" value={status} onChange={(v) => set({ status: v })} options={statuses} all="All statuses" />
      </div>
      <Panel title={list.length + (list.length === 1 ? " record" : " records")}>
        {list.length === 0 ? (
          <div className="text-sm text-muted-foreground">
            Nothing matches.{" "}
            {(q || village || status) && (
              <button type="button" className="font-medium text-emerald hover:underline" onClick={() => set({ q: "", village: "", status: "" })}>
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <ul className="divide-y">
            {list.map((r) => (
              <li key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 py-2.5 text-sm sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_6.5rem_auto]">
                <div className="min-w-0">
                  <div className="truncate font-medium">{r.household_code}</div>
                  <div className="truncate text-xs text-muted-foreground">
                    {r.village_name} · Ward {r.ward_number}
                  </div>
                </div>
                <div className="hidden min-w-0 truncate text-xs text-muted-foreground sm:block">
                  {r.household_size} people · {r.drinking_water_source} · {r.date}
                </div>
                <div className="justify-self-end sm:justify-self-start">
                  <Tag kind={r.sync} />
                </div>
                <div className="col-span-2 flex gap-1.5 sm:col-span-1">
                  <Button variant="outline" size="sm" className="h-9 flex-1 sm:flex-none" onClick={() => setViewing(r)} aria-label={"View " + r.household_code}>
                    <Eye aria-hidden /> View
                  </Button>
                  <Button asChild variant="outline" size="sm" className="h-9 flex-1 sm:flex-none">
                    <Link to="/survey" search={{ edit: r.id }} aria-label={"Edit " + r.household_code}>
                      <Pencil aria-hidden /> Edit
                    </Link>
                  </Button>
                  <Confirm
                    trigger={
                      <Button variant="outline" size="sm" className="h-9 flex-1 text-destructive sm:flex-none" aria-label={"Delete " + r.household_code}>
                        <Trash2 aria-hidden /> Delete
                      </Button>
                    }
                    title={"Delete " + r.household_code + "?"}
                    text="This removes the record for good."
                    action="Delete record"
                    onConfirm={() => void remove(r)}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Details row={viewing} onClose={() => setViewing(null)} />
    </>
  );
}
