import { chromium } from "@playwright/test";
import { mkdtemp, rm, realpath } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, dirname, basename, resolve } from "node:path";
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { once } from "node:events";
import assert from "node:assert/strict";

const origin = "http://127.0.0.1:3002";
const require = createRequire(import.meta.url);
const tempRoot = await realpath(tmpdir());
const profile = await mkdtemp(join(tempRoot, "nabz-asha-test-"));
let context;
let server;
const options = {channel:"chrome",headless:true,viewport:{width:390,height:844}};
async function reachable() {
  try { await fetch(origin+"/asha", {signal:AbortSignal.timeout(1000)}); return true; }
  catch { return false; }
}
try {
  assert.equal(await reachable(),false,"Dedicated test port must be free");
  server = spawn(process.execPath, [require.resolve("next/dist/bin/next"),"start","--hostname","127.0.0.1","--port","3002"], {
    cwd:resolve("apps/web"), env:{...process.env,NEXT_TELEMETRY_DISABLED:"1"}, stdio:"ignore", windowsHide:true,
  });
  for (let i=0; i<30 && !(await reachable()); i++) await new Promise(r=>setTimeout(r,1000));
  assert.equal(await reachable(),true);
  context = await chromium.launchPersistentContext(profile, options);
  let page = context.pages()[0];
  await page.goto(origin+"/asha");
  await page.getByText("Offline shell ready").waitFor({timeout:60000});
  const cdp = await context.newCDPSession(page);
  assert.deepEqual((await cdp.send("Page.getInstallabilityErrors")).installabilityErrors, []);
  const browserSession = await context.browser().newBrowserCDPSession();
  const manifestId = origin + "/asha";
  await browserSession.send("PWA.install", {manifestId, installUrlOrBundleUrl:manifestId});
  await browserSession.send("PWA.uninstall", {manifestId});
  console.log("Installed and uninstalled in temporary Chrome profile");
  await page.reload();
  await page.getByText("Offline shell ready").waitFor({timeout:60000});
  await page.getByRole("button",{name:"Create encounter"}).click();
  await page.getByRole("button",{name:"Confirm fictional facts"}).click();
  await page.getByText("Pending sync",{exact:true}).waitFor();
  await context.close();
  context = undefined;
  const stopped = once(server, "exit");
  server.kill();
  await stopped;
  assert.equal(await reachable(),false,"Web server stopped before offline restart");
  console.log("Web server stopped; beginning fresh offline browser process");
  context = await chromium.launchPersistentContext(profile, options);
  await context.setOffline(true);
  page = context.pages()[0];
  const navigation=await page.goto(origin+"/asha");
  assert.equal(navigation.fromServiceWorker(),true);
  await page.getByText("Offline shell ready").waitFor({timeout:30000});
  await page.getByText("Offline mode",{exact:true}).waitFor();
  await page.getByTestId("asha-encounter").getByText("Pending sync",{exact:true}).waitFor();
  assert.match(await page.getByTestId("asha-encounter").innerText(),/EMERGENCY/);
  console.log("Offline process restart and deterministic encounter retained");
  await page.screenshot({path:"apps/web/.next/asha-offline-mobile.png",fullPage:true});
  await page.goto(origin+"/assessment");
  await page.getByRole("heading",{name:/Offline/}).waitFor();
  assert.equal(new URL(page.url()).pathname,"/offline");
  await page.getByRole("link",{name:/Open ASHA/}).click();
  await page.getByTestId("asha-encounter").waitFor();
  console.log("Offline fallback redirect and return verified");
  page.once("dialog",dialog=>dialog.accept());
  await page.getByRole("button",{name:"Delete encounter"}).click();
  await page.getByText("No matching encounters.").waitFor();
  await page.reload();
  await page.getByText("No matching encounters.").waitFor();
  assert.equal(await page.getByTestId("asha-encounter").count(),0);
  console.log("Unsent record local deletion persisted without server access");
} finally {
  if (context) await context.close().catch(()=>{});
  if (server && server.exitCode===null && server.signalCode===null) server.kill();
  const resolved = await realpath(profile);
  if (dirname(resolved)===tempRoot && basename(resolved).startsWith("nabz-asha-test-")) await rm(resolved,{recursive:true,force:true});
}
