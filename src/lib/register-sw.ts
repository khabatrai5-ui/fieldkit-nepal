// The only place the offline service worker is registered. It runs on the published
// site only: never in development, the Lovable preview, or inside an iframe.
const PREVIEW_LABEL = /^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/;
const LOVABLE_HOSTS = [".lovable.app", ".gpt-eng.com", ".gptengineer.run"];
const APP_PATHS = ["/", "/survey", "/records", "/needs", "/insights", "/sync", "/settings"];

function refused(): boolean {
  if (!import.meta.env.PROD) return true;
  if (window.self !== window.top) return true;
  if (new URLSearchParams(location.search).get("sw") === "off") return true;
  const host = location.hostname.toLowerCase();
  const label = host.split(".")[0] ?? "";
  if (LOVABLE_HOSTS.some((h) => host.endsWith(h))) {
    if (PREVIEW_LABEL.test(label)) return true;
    if (/^project--.+-dev$/.test(label)) return true;
  }
  for (const d of ["lovableproject.com", "lovableproject-dev.com", "beta.lovable.dev"]) {
    if (host === d || host.endsWith("." + d)) return true;
  }
  return false;
}

export async function registerOfflineWorker(): Promise<void> {
  if (!("serviceWorker" in navigator)) return;
  if (refused()) {
    const regs = await navigator.serviceWorker.getRegistrations();
    await Promise.all(
      regs
        .filter((r) => (r.active ?? r.waiting ?? r.installing)?.scriptURL.endsWith("/sw.js"))
        .map((r) => r.unregister()),
    );
    return;
  }
  try {
    const registration = await navigator.serviceWorker.register("/sw.js");
    await navigator.serviceWorker.ready;
    // Keep a copy of each page so the app opens without internet.
    const cache = await caches.open("workbox-runtime-" + registration.scope);
    for (const path of APP_PATHS) {
      if (await cache.match(path)) continue;
      try {
        const res = await fetch(path, { credentials: "same-origin" });
        if (res.ok) await cache.put(path, res);
      } catch {
        // Offline right now: the page is cached the next time it loads.
      }
    }
  } catch {
    // Offline support is optional; the app still works online.
  }
}
