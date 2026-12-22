import { createFileRoute } from "@tanstack/react-router";
import { Check, RotateCcw, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { Bars, Loading, PageTitle, Panel, Pick, rankNeeds, SampleBanner, Tag } from "@/components/fieldkit/bits";
import { Confirm } from "@/components/fieldkit/Confirm";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { pageHead } from "@/lib/head";
import { cn } from "@/lib/utils";
import { problemTag, useFieldkit } from "@/offline/hooks";
import { requestSync } from "@/offline/manager";
import { NEEDS } from "@/offline/options";
import { addProblem, deleteProblem, setProblemStatus } from "@/offline/problems";

export const Route = createFileRoute("/needs")({
  head: () => pageHead("Community Needs", "Report village problems and see the needs households raise most."),
  component: Needs,
});

const URGENCY = [
  { key: "low", label: "Low" },
  { key: "medium", label: "Medium" },
  { key: "high", label: "High" },
] as const;
type Urgency = (typeof URGENCY)[number]["key"];

function Needs() {
  const { ready, records, problems, scope, local, hasSamples } = useFieldkit();
  const [village, setVillage] = useState("");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [urgency, setUrgency] = useState<Urgency>("medium");
  const [error, setError] = useState<string | null>(null);
  if (!ready) return <Loading />;

  const villages = [...new Set(records.map((r) => r.village_name))].sort();
  const lack = (test: (r: (typeof records)[number]) => boolean) => records.filter(test).length;
  const limited = (v: string) => v === "Limited" || v === "Poor";
  const open = problems.filter((p) => p.status === "open").length;

  const add = async () => {
    try {
      await addProblem(scope, { village, category, description, urgency });
      setVillage("");
      setCategory("");
      setDescription("");
      setUrgency("medium");
      setError(null);
      requestSync();
      toast.success("Problem saved on this device");
    } catch (e) {
      setError(e instanceof z.ZodError ? (e.issues[0]?.message ?? "Check the form") : "Could not save");
    }
  };
  const act = async (fn: () => Promise<void>, done: string) => {
    try {
      await fn();
      requestSync();
      toast.success(done);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong");
    }
  };

  return (
    <>
      <PageTitle title="Community Needs" />
      <SampleBanner show={hasSamples} />
      <Panel title="Report a problem">
        <form
          className="grid gap-3 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            void add();
          }}
        >
          <div>
            <Label htmlFor="pv" className="mb-1.5 block">
              Village
            </Label>
            <Input id="pv" list="villages" className="h-10 bg-card" maxLength={80} value={village} onChange={(e) => setVillage(e.target.value)} />
            <datalist id="villages">
              {villages.map((v) => (
                <option key={v} value={v} />
              ))}
            </datalist>
          </div>
          <div>
            <Label htmlFor="pc" className="mb-1.5 block">
              Category
            </Label>
            <Pick id="pc" label="Category" value={category} onChange={setCategory} options={NEEDS} />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="pd" className="mb-1.5 block">
              Description
            </Label>
            <Textarea id="pd" className="bg-card" rows={2} maxLength={500} value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <Label className="mb-1.5 block">Urgency</Label>
            <div role="radiogroup" aria-label="Urgency" className="flex flex-wrap gap-2">
              {URGENCY.map((u) => (
                <button
                  key={u.key}
                  type="button"
                  role="radio"
                  aria-checked={urgency === u.key}
                  onClick={() => setUrgency(u.key)}
                  className={cn(
                    "h-10 min-w-20 flex-1 rounded-md border px-3 text-sm transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring sm:flex-none",
                    urgency === u.key ? "border-emerald bg-emerald text-emerald-foreground" : "bg-card hover:border-emerald",
                  )}
                >
                  {u.label}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
            <Button type="submit" className="h-10">
              Add problem
            </Button>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
          </div>
        </form>
      </Panel>

      <Panel title={"Reported problems · " + open + " open"} className="mt-4">
        {problems.length === 0 ? (
          <p className="text-sm text-muted-foreground">No problems reported.</p>
        ) : (
          <ul className="divide-y">
            {problems.map((p) => (
              <li key={p.id} className="grid gap-2 py-3 text-sm sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-medium">{p.village}</span>
                    <span className="text-xs text-muted-foreground">{p.category}</span>
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-xs font-medium",
                        p.urgency === "high"
                          ? "bg-destructive/10 text-destructive"
                          : p.urgency === "low"
                            ? "bg-muted text-muted-foreground"
                            : "bg-warning/10 text-warning",
                      )}
                    >
                      {p.urgency === "high" ? "High urgency" : p.urgency === "low" ? "Low urgency" : "Medium urgency"}
                    </span>
                    <span className={cn("text-xs font-medium", p.status === "solved" ? "text-emerald" : "text-warning")}>
                      {p.status === "solved" ? "Solved" : "Open"}
                    </span>
                    <Tag kind={problemTag(p, local)} />
                  </div>
                  <p className={cn("mt-0.5 break-words", p.status === "solved" && "text-muted-foreground line-through")}>{p.description}</p>
                </div>
                <div className="flex gap-1.5">
                  {p.status === "open" ? (
                    <Button variant="outline" size="sm" className="h-9 flex-1 sm:flex-none" onClick={() => void act(() => setProblemStatus(scope, p.id, "solved"), "Marked solved")}>
                      <Check aria-hidden /> Mark solved
                    </Button>
                  ) : (
                    <Button variant="outline" size="sm" className="h-9 flex-1 sm:flex-none" onClick={() => void act(() => setProblemStatus(scope, p.id, "open"), "Reopened")}>
                      <RotateCcw aria-hidden /> Reopen
                    </Button>
                  )}
                  <Confirm
                    trigger={
                      <Button variant="outline" size="sm" className="h-9 flex-1 text-destructive sm:flex-none" aria-label={"Delete problem in " + p.village}>
                        <Trash2 aria-hidden /> Delete
                      </Button>
                    }
                    title="Delete this problem?"
                    text={p.village + ": " + p.description}
                    action="Delete problem"
                    onConfirm={() => void act(() => deleteProblem(scope, p.id), "Problem deleted")}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <Panel title="Most reported needs">
          <Bars rows={rankNeeds(records)} total={records.length} />
        </Panel>
        <Panel title="Households with limited access">
          <Bars
            rows={[
              ["Drinking water", lack((r) => ["Well", "Spring", "River"].includes(r.drinking_water_source))],
              ["Roads", lack((r) => limited(r.road_accessibility))],
              ["Healthcare", lack((r) => limited(r.healthcare_accessibility))],
              ["Education", lack((r) => limited(r.school_accessibility))],
              ["Electricity", lack((r) => r.electricity_available !== "Reliable")],
            ]}
            total={records.length}
          />
        </Panel>
      </div>
    </>
  );
}
