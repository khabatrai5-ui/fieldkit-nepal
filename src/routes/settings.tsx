import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { Loading, PageTitle, Panel } from "@/components/fieldkit/bits";
import { exportCsv } from "@/components/fieldkit/exports";
import { Button } from "@/components/ui/button";
import { AccountControls, SignInButtons } from "@/integrations/auth/auth-controls";
import { lovable } from "@/integrations/lovable-client";
import { deliverFile } from "@/lib/download";
import { pageHead } from "@/lib/head";
import { db } from "@/offline/db";
import { useFieldkit } from "@/offline/hooks";
import { requestSync } from "@/offline/manager";
import { addProblem } from "@/offline/problems";
import { addSamples, removeSamples } from "@/offline/samples";
import { submitSurvey } from "@/offline/surveys";

export const Route = createFileRoute("/settings")({
  validateSearch: z.object({
    error: z.string().optional(),
    error_description: z.string().optional(),
  }),
  head: () => pageHead("Settings", "Account, sample data, backup and storage for this device."),
  component: SettingsPage,
});

const backupSchema = z.object({
  surveys: z.array(z.looseObject({ id: z.string().uuid() })).default([]),
  problems: z.array(z.looseObject({ village: z.string(), category: z.string(), description: z.string() })).default([]),
});

function SettingsPage() {
  const { ready, records, problems, scope, local, hasSamples } = useFieldkit();
  const { data: session } = lovable.auth.useSession();
  const search = Route.useSearch();
  const file = useRef<HTMLInputElement>(null);
  const [usage, setUsage] = useState<string | null>(null);

  useEffect(() => {
    void navigator.storage?.estimate?.().then((e) => {
      if (e.usage !== undefined) setUsage((e.usage / 1024 / 1024).toFixed(1) + " MB used on this device");
    });
  }, [records.length]);

  if (!ready) return <Loading />;
  const real = records.filter((r) => !r.sample);

  const backup = () => {
    const data = {
      exported_at: new Date().toISOString(),
      surveys: real.map(({ sync: _s, date: _d, ...r }) => r),
      problems: problems.filter((p) => !p.sample),
    };
    void deliverFile(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }), "fieldkit-backup.json");
  };
  const restore = async (f: File) => {
    try {
      const data = backupSchema.parse(JSON.parse(await f.text()));
      const have = new Set((await db().surveys.toArray()).map((r) => r.id));
      let added = 0;
      for (const r of data.surveys) {
        if (have.has(r.id)) continue;
        try {
          const { sample: _sample, server_version: _v, deleted_at: _gone, ...rest } = r;
          await submitSurvey(scope, rest, r.id, typeof r["created_at"] === "string" ? { createdAt: r["created_at"] } : {});
          added++;
        } catch {
          // Skip rows that do not pass the survey checks.
        }
      }
      const known = new Set(problems.map((p) => p.village + "|" + p.description));
      for (const p of data.problems) {
        if (known.has(p.village + "|" + p.description)) continue;
        try {
          await addProblem(scope, p);
          added++;
        } catch {
          // Skip invalid problems.
        }
      }
      requestSync();
      toast.success("Restored " + added + (added === 1 ? " item" : " items"));
    } catch {
      toast.error("That file is not a FIELDKIT backup");
    }
  };

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <PageTitle title="Settings" />

      <Panel title="Account">
        {search.error && (
          <div role="alert" className="mb-3 rounded-md border border-destructive/40 px-3 py-2 text-sm">
            <p className="font-medium text-destructive">Sign-in did not complete.</p>
            {search.error_description && <p className="text-muted-foreground">{search.error_description}</p>}
          </div>
        )}
        {session?.user ? (
          <>
            <AccountControls locale="en" />
            <p className="mt-3 text-sm text-muted-foreground">
              {local ? "Connecting this device to your account…" : "Surveys and problems sync to your account."}
            </p>
          </>
        ) : (
          <>
            <p className="mb-3 text-sm text-muted-foreground">
              {local ? "Sign in to back up and sync. Without an account everything stays on this device." : "Signed out. Sign in again to sync; your records are still on this device."}
            </p>
            <SignInButtons locale="en" callbackURL="/settings" errorCallbackURL="/settings" />
          </>
        )}
      </Panel>

      <Panel title="Sample data">
        <p className="mb-3 text-sm text-muted-foreground">
          {hasSamples ? "Sample rows are on this device. They are marked Sample and never synced." : "No sample data on this device."}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            className="h-10"
            disabled={!hasSamples}
            onClick={() => void removeSamples().then((n) => toast.success("Removed " + n + " sample items"))}
          >
            Remove sample data
          </Button>
          <Button variant="outline" className="h-10" disabled={hasSamples} onClick={() => void addSamples(scope).then(() => toast.success("Sample data added"))}>
            Add sample data
          </Button>
        </div>
      </Panel>

      <Panel title="Backup">
        <p className="mb-3 text-sm text-muted-foreground">
          {real.length} surveys, {problems.filter((p) => !p.sample).length} problems. Sample data is left out.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" className="h-10" onClick={backup}>
            Download backup
          </Button>
          <Button variant="outline" className="h-10" disabled={!real.length} onClick={() => void exportCsv(real)}>
            Download CSV
          </Button>
          <Button variant="outline" className="h-10" onClick={() => file.current?.click()}>
            Restore backup
          </Button>
          <input
            ref={file}
            type="file"
            accept="application/json,.json"
            className="hidden"
            aria-label="Backup file"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) void restore(f);
            }}
          />
        </div>
      </Panel>

      <Panel title="Storage">
        <p className="text-sm text-muted-foreground">{usage ?? "Stored in this browser."}</p>
      </Panel>
    </div>
  );
}
