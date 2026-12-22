import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { Choice, PageTitle, Panel, Pick, Tag } from "@/components/fieldkit/bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { pageHead } from "@/lib/head";
import { cn } from "@/lib/utils";
import { db, type SurveyRow } from "@/offline/db";
import { requestSync } from "@/offline/manager";
import { BOOL_KEYS, FIELDS, NEEDS, STEPS, type FieldKey } from "@/offline/options";
import { useScope } from "@/offline/scope";
import { submitSurvey } from "@/offline/surveys";

export const Route = createFileRoute("/survey")({
  validateSearch: z.object({ edit: z.string().optional() }),
  head: () => pageHead("New Survey", "Record a household survey. It is saved on this device and synced later."),
  component: Survey,
});

type Draft = { values: Partial<Record<FieldKey, string>>; needs: string[]; notes: string };
const EMPTY: Draft = { values: {}, needs: [], notes: "" };
type Errors = Partial<Record<FieldKey | "needs", string>>;

function fromRow(row: SurveyRow): Draft {
  const values: Partial<Record<FieldKey, string>> = {};
  for (const f of FIELDS) {
    const v = row[f.key];
    if (v === null || v === undefined) continue;
    values[f.key] = typeof v === "boolean" ? (v ? "Yes" : "No") : String(v);
  }
  return { values, needs: [...row.needs], notes: row.additional_notes };
}

function check(draft: Draft, step: number): Errors {
  const errs: Errors = {};
  for (const f of FIELDS.filter((x) => x.step === step)) {
    const v = (draft.values[f.key] ?? "").trim();
    if (!v) errs[f.key] = f.key === "consent_confirmed" ? "Consent is required" : "Required";
    else if (f.kind === "number") {
      const n = Number(v);
      const min = f.key === "school_age_children" ? 0 : 1;
      if (!Number.isInteger(n) || n < min) errs[f.key] = "Enter a whole number";
      else if (f.key === "school_age_children" && n > Number(draft.values.household_size ?? 0)) {
        errs[f.key] = "More than family members";
      }
    }
  }
  if (step === 4 && draft.needs.length === 0) errs.needs = "Choose at least one";
  return errs;
}

function Survey() {
  const { edit } = Route.useSearch();
  const navigate = Route.useNavigate();
  const scope = useScope();
  const draftKey = "draft:" + scope.user_id;
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [editing, setEditing] = useState<SurveyRow | null>(null);
  const [step, setStep] = useState(0);
  const [errs, setErrs] = useState<Errors>({});
  const [done, setDone] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);

  // Load the record being edited, or the unfinished draft kept on this device.
  useEffect(() => {
    let live = true;
    setLoaded(false);
    void (async () => {
      if (edit) {
        const row = await db().surveys.get(edit);
        if (!live) return;
        if (row && row.user_id === scope.user_id && !row.deleted_at) {
          setEditing(row);
          setDraft(fromRow(row));
        } else {
          toast.error("That record is not on this device");
          void navigate({ to: "/survey", search: {}, replace: true });
        }
      } else {
        const saved = (await db().meta.get(draftKey))?.value as Draft | undefined;
        if (!live) return;
        setEditing(null);
        setDraft(saved && typeof saved === "object" && saved.values ? saved : EMPTY);
      }
      setStep(0);
      setErrs({});
      setLoaded(true);
    })();
    return () => {
      live = false;
    };
  }, [edit, draftKey, scope.user_id, navigate]);

  const update = (next: Draft) => {
    setDraft(next);
    if (!editing) void db().meta.put({ key: draftKey, value: next });
  };
  const setValue = (key: FieldKey, v: string) => {
    update({ ...draft, values: { ...draft.values, [key]: v } });
    if (errs[key]) setErrs(({ [key]: _gone, ...rest }) => rest);
  };
  const next = () => {
    const e = check(draft, step);
    setErrs(e);
    if (Object.keys(e).length === 0) setStep(step + 1);
  };
  const submit = async () => {
    for (let s = 0; s < STEPS.length; s++) {
      const e = check(draft, s);
      if (Object.keys(e).length) {
        setErrs(e);
        setStep(s);
        return;
      }
    }
    const input: Record<string, unknown> = { needs: draft.needs, additional_notes: draft.notes };
    for (const f of FIELDS) {
      const v = draft.values[f.key];
      input[f.key] = BOOL_KEYS.includes(f.key) ? v === "Yes" : v;
    }
    if (editing) input["household_code"] = editing.household_code;
    setSaving(true);
    try {
      const row = await submitSurvey(scope, input, editing?.id);
      if (!editing) await db().meta.delete(draftKey);
      requestSync();
      setDone(row.household_code);
      setDraft(EMPTY);
      toast.success("Saved on this device");
    } catch (e) {
      const issue = e instanceof z.ZodError ? e.issues[0] : undefined;
      toast.error(issue ? issue.path.join(".") + ": " + issue.message : e instanceof Error ? e.message : "Could not save");
    } finally {
      setSaving(false);
    }
  };
  const restart = () => {
    setDone(null);
    setEditing(null);
    setDraft(EMPTY);
    setStep(0);
    setErrs({});
    void navigate({ to: "/survey", search: {}, replace: true });
  };

  if (done) {
    return (
      <Panel className="mx-auto max-w-xl">
        <p className="text-xs text-muted-foreground">Saved on this device</p>
        <h1 className="mt-1 text-xl font-semibold">{done}</h1>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={restart}>New survey</Button>
          <Button asChild variant="outline">
            <Link to="/records">View records</Link>
          </Button>
        </div>
      </Panel>
    );
  }

  return (
    <div className="mx-auto max-w-xl">
      <PageTitle title={editing ? "Edit " + editing.household_code : "New Survey"}>
        {editing?.sample && <Tag kind="Sample" />}
      </PageTitle>
      <ol className="mb-4 grid grid-cols-5 gap-1.5" aria-label="Steps">
        {STEPS.map((name, i) => (
          <li key={name} aria-current={i === step ? "step" : undefined}>
            <div className={cn("h-1 rounded-sm", i <= step ? "bg-emerald" : "bg-border")} />
            <div className={cn("mt-1 truncate text-xs", i === step ? "font-medium" : "text-muted-foreground")}>{name}</div>
          </li>
        ))}
      </ol>
      <Panel>
        {!loaded ? (
          <div className="h-40" aria-busy="true" />
        ) : (
          <div className="space-y-4">
            {FIELDS.filter((f) => f.step === step).map((f) => {
              const v = draft.values[f.key] ?? "";
              const err = errs[f.key];
              return (
                <div key={f.key}>
                  <Label htmlFor={f.key} className="mb-1.5 block">
                    {f.label}
                  </Label>
                  {f.kind === "choice" ? (
                    <Choice label={f.label} value={v} onChange={(x) => setValue(f.key, x)} options={f.options} />
                  ) : f.kind === "select" ? (
                    <Pick id={f.key} label={f.label} value={v} onChange={(x) => setValue(f.key, x)} options={f.options} />
                  ) : (
                    <Input
                      id={f.key}
                      className="h-10 bg-card"
                      value={v}
                      maxLength={120}
                      {...(f.kind === "number" ? { inputMode: "numeric" as const } : {})}
                      aria-invalid={err ? true : undefined}
                      onChange={(e) => setValue(f.key, e.target.value)}
                    />
                  )}
                  {err && <p className="mt-1 text-xs text-destructive">{err}</p>}
                </div>
              );
            })}
            {step === 4 && (
              <>
                <div>
                  <Label className="mb-1.5 block">Needs</Label>
                  <div className="flex flex-wrap gap-2">
                    {NEEDS.map((n) => {
                      const on = draft.needs.includes(n);
                      return (
                        <button
                          key={n}
                          type="button"
                          aria-pressed={on}
                          onClick={() => {
                            update({ ...draft, needs: on ? draft.needs.filter((x) => x !== n) : [...draft.needs, n] });
                            setErrs(({ needs: _gone, ...rest }) => rest);
                          }}
                          className={cn(
                            "h-10 rounded-md border px-3 text-sm transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring",
                            on ? "border-emerald bg-emerald text-emerald-foreground" : "bg-card hover:border-emerald",
                          )}
                        >
                          {n}
                        </button>
                      );
                    })}
                  </div>
                  {errs.needs && <p className="mt-1 text-xs text-destructive">{errs.needs}</p>}
                </div>
                <div>
                  <Label htmlFor="notes" className="mb-1.5 block">
                    Notes
                  </Label>
                  <Textarea
                    id="notes"
                    className="bg-card"
                    maxLength={1000}
                    value={draft.notes}
                    onChange={(e) => update({ ...draft, notes: e.target.value })}
                  />
                </div>
              </>
            )}
          </div>
        )}
      </Panel>
      <div className="mt-4 flex gap-2">
        <Button variant="outline" className="h-10" disabled={step === 0} onClick={() => setStep(step - 1)}>
          Back
        </Button>
        {editing && (
          <Button variant="ghost" className="h-10" onClick={restart}>
            Cancel
          </Button>
        )}
        <span className="flex-1" />
        {step < STEPS.length - 1 ? (
          <Button className="h-10 min-w-24" onClick={next}>
            Next
          </Button>
        ) : (
          <Button className="h-10" disabled={saving} onClick={() => void submit()}>
            {editing ? "Save changes" : "Submit survey"}
          </Button>
        )}
      </div>
      {!editing && <p className="mt-3 text-xs text-muted-foreground">Your answers are kept on this device as you type.</p>}
    </div>
  );
}
