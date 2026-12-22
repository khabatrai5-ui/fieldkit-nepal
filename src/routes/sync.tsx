import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";

import { Loading, PageTitle, Panel, Stats } from "@/components/fieldkit/bits";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/head";
import { useFieldkit, useOnline } from "@/offline/hooks";
import { runSync, useSyncState } from "@/offline/manager";
import { resolveConflict, retryFailed } from "@/offline/sync";

export const Route = createFileRoute("/sync")({
  head: () => pageHead("Sync Center", "See what is waiting on this device and send it to the cloud."),
  component: SyncCenter,
});

function SyncCenter() {
  const { ready, records, problems, ops, conflicts, scope, local } = useFieldkit();
  const online = useOnline();
  const sync = useSyncState();
  const [busy, setBusy] = useState(false);
  if (!ready) return <Loading />;

  const real = records.filter((r) => !r.sample);
  const waitingProblems = problems.filter((p) => p.dirty && !p.sample);
  const failed = ops.filter((o) => o.status === "failed");
  const pending = ops.filter((o) => o.status === "pending");
  const go = async (retry: boolean) => {
    setBusy(true);
    try {
      if (retry) await retryFailed(scope);
      await runSync();
      toast.success("Sync finished");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageTitle title="Sync Center" />
      <Panel title="Connection">
        <p className="text-sm">
          {online ? "Online" : "Offline"}
          {" · "}
          {local ? "Not signed in" : sync.status === "syncing" ? "Syncing now" : sync.lastSyncedAt ? "Last synced " + new Date(sync.lastSyncedAt).toLocaleTimeString() : "Not synced yet"}
        </p>
        {sync.error && (
          <p role="alert" className="mt-1 text-sm text-destructive">
            {sync.error}
          </p>
        )}
        {local ? (
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <p className="text-sm text-muted-foreground">Records stay on this device until you sign in.</p>
            <Button asChild variant="outline" className="h-10">
              <Link to="/settings">Sign in</Link>
            </Button>
          </div>
        ) : (
          <div className="mt-3 flex flex-wrap gap-2">
            <Button className="h-10" disabled={!online || busy || sync.status === "syncing"} onClick={() => void go(false)}>
              Sync now
            </Button>
            <Button variant="outline" className="h-10" disabled={!online || busy || failed.length === 0} onClick={() => void go(true)}>
              Retry failed
            </Button>
          </div>
        )}
      </Panel>

      <div className="mt-4">
        <Stats
          items={[
            [local ? "On this device" : "Waiting", local ? real.length + problems.filter((p) => !p.sample).length : pending.length + waitingProblems.length],
            ["Synced", real.filter((r) => r.sync === "Synced").length + problems.filter((p) => p.synced && !p.dirty).length],
            ["Failed", failed.length],
            ["Conflicts", conflicts.length],
          ]}
        />
      </div>

      <Panel title="Waiting to upload">
        {ops.length + waitingProblems.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nothing waiting.</p>
        ) : (
          <ul className="divide-y text-sm">
            {ops.map((o) => (
              <li key={o.seq} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 py-2">
                <div className="min-w-0">
                  <div className="truncate font-medium">{o.payload.household_code}</div>
                  <div className="truncate text-xs text-muted-foreground">
                    Survey · {o.operation_type.toLowerCase()}
                    {o.last_error ? " · " + o.last_error : ""}
                  </div>
                </div>
                <span className={o.status === "pending" ? "text-xs text-warning" : "text-xs text-destructive"}>{o.status}</span>
              </li>
            ))}
            {waitingProblems.map((p) => (
              <li key={p.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 py-2">
                <div className="min-w-0">
                  <div className="truncate font-medium">{p.village}</div>
                  <div className="truncate text-xs text-muted-foreground">Problem · {p.description}</div>
                </div>
                <span className="text-xs text-warning">pending</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {conflicts.length > 0 && (
        <Panel title="Conflicts" className="mt-4">
          <ul className="divide-y text-sm">
            {conflicts.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-2 py-2">
                <span className="mr-auto">{c.remote.household_code} was changed elsewhere.</span>
                <Button variant="outline" size="sm" className="h-9" onClick={() => void resolveConflict(scope, c.id, "local").then(() => runSync())}>
                  Keep mine
                </Button>
                <Button variant="outline" size="sm" className="h-9" onClick={() => void resolveConflict(scope, c.id, "server")}>
                  Keep cloud copy
                </Button>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </>
  );
}
