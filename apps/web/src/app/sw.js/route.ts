import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
export const dynamic = "force-dynamic";
async function assets(directory: string, prefix: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(entries.map(entry => entry.isDirectory()
    ? assets(join(directory, entry.name), prefix + entry.name + "/")
    : Promise.resolve([prefix + entry.name])));
  return nested.flat().filter(path => !path.endsWith(".map"));
}
export async function GET() {
  const build = (await readFile(join(process.cwd(), ".next", "BUILD_ID"), "utf8")).trim();
  const paths = await assets(join(process.cwd(), ".next", "static"), "/_next/static/");
  const shell = ["/asha", "/offline", "/manifest.webmanifest", "/asha-icon-192.png", "/asha-icon-512.png", ...paths];
  const script = `
const name = "nabz-asha-" + ${JSON.stringify(build)};
const shell = ${JSON.stringify(shell)};
self.addEventListener("install", event => {
  event.waitUntil(caches.open(name).then(cache => cache.addAll(shell)));
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith("nabz-asha-") && k !== name).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/") || url.searchParams.has("_rsc")) return;
  if (request.mode === "navigate") {
    if (url.pathname === "/asha" || url.pathname === "/offline") {
      event.respondWith(caches.open(name).then(async cache => await cache.match(url.pathname) || fetch(request)));
    } else {
      event.respondWith(fetch(request).catch(() => Response.redirect(new URL("/offline", location.origin), 302)));
    }
  } else if (shell.includes(url.pathname) && !url.search) {
    event.respondWith(caches.open(name).then(async cache => await cache.match(request) || fetch(request)));
  }
});`;
  return new Response(script, { headers: { "Content-Type": "application/javascript", "Cache-Control": "no-store", "Service-Worker-Allowed": "/" } });
}
