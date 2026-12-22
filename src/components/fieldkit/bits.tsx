import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { daysAgo, type RecordRow, type SyncTag } from "@/offline/hooks";
import { NEEDS } from "@/offline/options";
import { removeSamples } from "@/offline/samples";

export function PageTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <h1 className="mr-auto text-xl font-semibold tracking-tight">{title}</h1>
      {children}
    </div>
  );
}

export function Panel({
  title,
  action,
  className,
  children,
}: {
  title?: string;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      className={cn(
        "min-w-0 rounded-lg border bg-card p-4 shadow-[var(--shadow-card)]",
        className,
      )}
    >
      {(title || action) && (
        <div className="mb-3 flex items-center gap-2">
          <h2 className="mr-auto text-sm font-semibold">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Stats({ items }: { items: [label: string, value: number | string][] }) {
  return (
    <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
      {items.map(([label, value]) => (
        <div key={label} className="rounded-lg border bg-card p-4 shadow-[var(--shadow-card)]">
          <div className="text-2xl font-semibold tabular-nums tracking-tight">{value}</div>
          <div className="mt-0.5 text-xs font-medium text-muted-foreground">{label}</div>
        </div>
      ))}
    </div>
  );
}

const TAG: Record<SyncTag, string> = {
  Sample: "border-dashed bg-muted/60 text-muted-foreground",
  Synced: "border-transparent bg-emerald/10 text-emerald",
  Pending: "border-transparent bg-warning/10 text-warning",
  "On device": "border-transparent bg-muted text-muted-foreground",
  Failed: "border-transparent bg-destructive/10 text-destructive",
};
export function Tag({ kind }: { kind: SyncTag }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium",
        kind === "Sample" ? "uppercase tracking-wide" : "",
        TAG[kind],
      )}
    >
      {kind !== "Sample" && <span className="size-1.5 rounded-full bg-current" aria-hidden />}
      {kind}
    </span>
  );
}

export function Bars({ rows, total }: { rows: [label: string, count: number][]; total: number }) {
  if (!total) return <p className="text-sm text-muted-foreground">No data yet.</p>;
  return (
    <div className="space-y-2">
      {rows.map(([label, count]) => {
        const pct = Math.round((count / total) * 100);
        return (
          <div key={label} className="grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)_3.5rem] items-center gap-2 text-sm">
            <span className="truncate">{label}</span>
            <div className="h-2 rounded-sm bg-muted">
              <div className="h-2 rounded-sm bg-emerald" style={{ width: pct + "%" }} />
            </div>
            <span className="text-right text-xs tabular-nums text-muted-foreground">
              {count} · {pct}%
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function ActivityChart({ records }: { records: RecordRow[] }) {
  const days = [6, 5, 4, 3, 2, 1, 0].map((n) => {
    const key = daysAgo(n);
    return { label: key.slice(5), count: records.filter((r) => r.date === key).length };
  });
  const max = Math.max(1, ...days.map((d) => d.count));
  const pts = days.map((d, i) => [20 + i * 60, 120 - (d.count / max) * 95] as const);
  return (
    <svg viewBox="0 0 400 145" className="w-full" role="img" aria-label="Surveys per day, last 7 days">
      <path d="M20 120H380" className="stroke-border" />
      <polyline
        fill="none"
        className="stroke-emerald"
        strokeWidth="2"
        points={pts.map((p) => p.join(",")).join(" ")}
      />
      {days.map((d, i) => {
        const [x, y] = pts[i] ?? [0, 0];
        return (
          <g key={d.label}>
            <circle cx={x} cy={y} r="3" className="fill-primary" />
            <text x={x} y={y - 8} fontSize="10" textAnchor="middle" className="fill-foreground">
              {d.count}
            </text>
            <text x={x} y="138" fontSize="10" textAnchor="middle" className="fill-muted-foreground">
              {d.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

const ALL = "__all";
export function Pick({
  label,
  value,
  onChange,
  options,
  all,
  className,
  id,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: readonly string[];
  all?: string;
  className?: string;
  id?: string;
}) {
  return (
    <Select
      value={value || (all ? ALL : "")}
      onValueChange={(v) => onChange(v === ALL ? "" : v)}
    >
      <SelectTrigger id={id} aria-label={label} className={cn("h-10 bg-card", className)}>
        <SelectValue placeholder="Select" />
      </SelectTrigger>
      <SelectContent>
        {all && <SelectItem value={ALL}>{all}</SelectItem>}
        {options.map((o) => (
          <SelectItem key={o} value={o}>
            {o}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

// Two or three options as large tap targets, easier than a dropdown on a phone.
export function Choice({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: readonly string[];
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o}
          type="button"
          role="radio"
          aria-checked={value === o}
          onClick={() => onChange(o)}
          className={cn(
            "h-10 min-w-20 flex-1 rounded-md border px-3 text-sm transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring sm:flex-none",
            value === o
              ? "border-emerald bg-emerald text-emerald-foreground"
              : "bg-card hover:border-emerald",
          )}
        >
          {o}
        </button>
      ))}
    </div>
  );
}

export function SampleBanner({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <div className="mb-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-lg border border-dashed bg-muted/50 px-4 py-3 text-sm">
      <p className="min-w-0">
        <span className="font-medium">Sample data.</span>{" "}
        <span className="text-muted-foreground">Not real. Stays on this device, never synced.</span>
      </p>
      <Button variant="outline" size="sm" className="shrink-0" onClick={() => void removeSamples()}>
        Remove sample data
      </Button>
    </div>
  );
}

export function Loading() {
  return <div className="h-40 rounded-md border bg-card" aria-busy="true" aria-label="Loading" />;
}

export const rankNeeds = (l: RecordRow[]): [string, number][] =>
  NEEDS.map((n): [string, number] => [n, l.filter((r) => r.needs.includes(n)).length]).sort(
    (a, b) => b[1] - a[1],
  );

export function distribution(l: RecordRow[], get: (r: RecordRow) => string): [string, number][] {
  const m = new Map<string, number>();
  for (const r of l) m.set(get(r), (m.get(get(r)) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
}

export const yesNo = (v: boolean): string => (v ? "Yes" : "No");
