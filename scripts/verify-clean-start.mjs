/** Verify the actual Windows launch command from a freshly prepared source tree. */
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const web = "http://127.0.0.1:3000", api = "http://127.0.0.1:8000";
async function reachable(url) {
  try { await fetch(url, {signal: AbortSignal.timeout(1200)}); return true; }
  catch { return false; }
}
assert.equal(process.platform, "win32", "This checks the Windows launcher.");
assert.equal(await reachable(web), false, "Port 3000 must be free.");
assert.equal(await reachable(api + "/health"), false, "Port 8000 must be free.");
const env = { ...process.env, NABZ_DATABASE_URL: "sqlite:///./data/nabz.db",
  NABZ_BACKEND_URL: api, NABZ_AI_PROVIDER: "deterministic", NABZ_SPEECH_PROVIDER: "demo" };
delete env.NABZ_GEMINI_API_KEY;
delete env.NABZ_SARVAM_API_KEY;
const child = spawn(process.env.ComSpec || "cmd.exe", ["/d", "/c", "call", join(root, "start.bat")], {cwd:root, env, stdio:"inherit", windowsHide:true});
try {
  let ready = false;
  for (let i = 0; i < 240; i++) {
    assert.equal(child.exitCode, null, "Startup process stopped early");
    try {
      const responses = await Promise.all([fetch(api + "/api/v1/health"),fetch(web + "/api/triage/health")]);
      if (responses.every(response => response.ok)) {
        const states = await Promise.all(responses.map(response => response.json()));
        ready = states.every(state => state.database === "ready");
        if (ready) break;
      }
    } catch { /* Wait for local build and service readiness. */ }
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  assert.ok(ready, "Full API and web-proxy readiness");
  const homepage = await fetch(web);
  assert.equal(homepage.status, 200);
  assert.ok((await homepage.text()).includes("NABZ"));
  const research = await (await fetch(web + "/api/research/report")).json();
  assert.equal(research.status.state, "available");
  const sample = await fetch(web + "/api/research/sample", {
    method:"POST", headers:{"Content-Type":"application/json"},
    body:JSON.stringify({simulated:true,sample_id:"held-out"}),
  });
  assert.equal(sample.status, 200);
  const prediction = await sample.json();
  assert.equal(prediction.status,"predicted");
  assert.equal(prediction.clinical_validation,false);
  console.log("Verified actual start.bat, complete database readiness, landing and bundled judge-only prediction.");
} finally {
  if (child.pid && child.exitCode === null) {
    spawnSync("taskkill.exe", ["/PID", String(child.pid), "/T", "/F"], {stdio:"ignore",windowsHide:true});
  }
  for (let i=0; i<30 && (await reachable(web)||await reachable(api+"/health")); i++) {
    await new Promise(resolve=>setTimeout(resolve,200));
  }
  assert.equal(await reachable(web),false,"Web launcher port still occupied");
  assert.equal(await reachable(api+"/health"),false,"API launcher port still occupied");
  console.log("Verified both owned launcher services stopped.");
}
