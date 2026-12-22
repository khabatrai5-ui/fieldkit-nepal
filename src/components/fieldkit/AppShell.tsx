import { Link, useLocation } from "@tanstack/react-router";
import {
  ChartColumn,
  ClipboardPlus,
  House,
  LayoutDashboard,
  Menu,
  RefreshCw,
  Settings,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { lovable } from "@/integrations/lovable-client";
import { registerOfflineWorker } from "@/lib/register-sw";
import { cn } from "@/lib/utils";
import { useFieldkit, useOnline } from "@/offline/hooks";
import { adoptAccount, runSync, useSyncState } from "@/offline/manager";
import { seedOnce } from "@/offline/samples";
import { getScope, useScope } from "@/offline/scope";

const NAV: { to: "/" | "/survey" | "/records" | "/needs" | "/insights" | "/sync" | "/settings"; label: string; icon: LucideIcon }[] = [
  { to: "/", label: "Overview", icon: LayoutDashboard },
  { to: "/survey", label: "New Survey", icon: ClipboardPlus },
  { to: "/records", label: "Household Records", icon: House },
  { to: "/needs", label: "Community Needs", icon: TriangleAlert },
  { to: "/insights", label: "Insights", icon: ChartColumn },
  { to: "/sync", label: "Sync Center", icon: RefreshCw },
  { to: "/settings", label: "Settings", icon: Settings },
];

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Main" className="flex flex-col gap-0.5">
      {NAV.map(({ to, label, icon: Icon }) => (
        <Link
          key={to}
          to={to}
          {...(onNavigate ? { onClick: onNavigate } : {})}
          activeOptions={{ exact: true, includeSearch: false }}
          className="flex h-10 items-center gap-3 rounded-md px-3 text-sm text-sidebar-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
          activeProps={{
            className: "bg-sidebar-accent text-sidebar-accent-foreground shadow-[inset_3px_0_0_var(--emerald)]",
            "aria-current": "page",
          }}
        >
          <Icon className="size-4 shrink-0" aria-hidden />
          {label}
        </Link>
      ))}
    </nav>
  );
}

function Brand() {
  return (
    <div className="px-3 pb-5">
      <div className="text-sm font-semibold tracking-[0.22em] text-sidebar-accent-foreground">FIELDKIT</div>
      <div className="text-xs text-sidebar-foreground/70">Household surveys · Nepal</div>
    </div>
  );
}

// Keeps this device in step with the account: links it after sign-in and syncs
// whenever the connection returns, once a minute, and after local changes.
function SyncAgent() {
  const { data: session } = lovable.auth.useSession();
  const uid = session?.user.id;
  const scope = useScope();
  const online = useOnline();

  useEffect(() => {
    void seedOnce(getScope());
    void registerOfflineWorker();
  }, []);
  useEffect(() => {
    if (uid && online) void adoptAccount(uid);
  }, [uid, online]);
  useEffect(() => {
    if (!online) return;
    void runSync();
    const t = setInterval(() => void runSync(), 60_000);
    return () => clearInterval(t);
  }, [online, scope.user_id]);
  return null;
}

function StatusPill() {
  const online = useOnline();
  const { ops, problems, local } = useFieldkit();
  const { status } = useSyncState();
  const waiting = local ? 0 : ops.length + problems.filter((p) => p.dirty && !p.sample).length;
  const text = !online ? "Offline" : status === "syncing" ? "Syncing" : waiting ? waiting + " waiting" : "Online";
  return (
    <Link
      to="/sync"
      className="inline-flex h-9 shrink-0 items-center gap-2 rounded-md border bg-card px-3 text-xs font-medium hover:border-emerald"
      aria-label={"Connection: " + text + ". Open Sync Center"}
    >
      <span className={cn("size-2 rounded-full", online ? "bg-emerald" : "bg-warning")} aria-hidden />
      {text}
    </Link>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const path = useLocation({ select: (l) => l.pathname });
  const title = NAV.find((n) => n.to === path)?.label ?? "FIELDKIT";

  return (
    <div className="min-h-screen">
      <SyncAgent />
      <aside className="no-print fixed inset-y-0 left-0 hidden w-60 flex-col bg-sidebar px-3 py-5 lg:flex">
        <Brand />
        <NavLinks />
      </aside>
      <div className="lg:pl-60">
        <header className="no-print sticky top-0 z-10 grid h-14 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 border-b bg-card px-3 sm:px-6">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger
              className="inline-flex size-10 items-center justify-center rounded-md border lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="size-4" aria-hidden />
            </SheetTrigger>
            <SheetContent side="left" className="w-64 border-sidebar-border bg-sidebar px-3 py-5 text-sidebar-foreground">
              <SheetTitle className="sr-only">Menu</SheetTitle>
              <SheetDescription className="sr-only">Pages of FIELDKIT</SheetDescription>
              <Brand />
              <NavLinks onNavigate={() => setOpen(false)} />
            </SheetContent>
          </Sheet>
          <span className="hidden lg:block" />
          <div className="min-w-0 truncate text-sm font-semibold">{title}</div>
          <StatusPill />
        </header>
        <main className="mx-auto max-w-5xl px-3 py-6 sm:px-6 sm:py-8">{children}</main>
      </div>
    </div>
  );
}
