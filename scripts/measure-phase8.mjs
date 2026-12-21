import { chromium } from "@playwright/test";
import { spawn, spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { readFile, writeFile, mkdtemp, rm, realpath } from "node:fs/promises";
import { join, resolve, dirname, basename } from "node:path";
import { performance } from "node:perf_hooks";
import { cpus, totalmem, platform } from "node:os";
import assert from "node:assert/strict";

const stage = process.argv[2];
assert.ok(stage === "before" || stage === "after", "Use before or after");
const require = createRequire(import.meta.url);
const api = resolve("apps/api"), web = resolve("apps/web");
const data = await realpath(join(api, "data"));
const temporary = await mkdtemp(join(data, "phase8-perf-"));
const database = join(temporary, "bench.db");
const python = join(api, ".venv", process.platform === "win32" ? "Scripts/python.exe" : "bin/python");
const backend = "http://127.0.0.1:8010", frontend = "http://127.0.0.1:3010";
const env = {...process.env, NABZ_DATABASE_URL: "sqlite:///" + database.replaceAll("\\", "/"),
  NABZ_AI_PROVIDER:"deterministic", NABZ_SPEECH_PROVIDER:"demo", NABZ_BACKEND_URL:backend, NEXT_TELEMETRY_DISABLED:"1"};
const jobs = [];
let browser;
const round = n => Math.round(n * 100) / 100;
function summary(values) {
  const sorted = [...values].sort((a,b)=>a-b);
  return {n:values.length, median:round(sorted[Math.floor(sorted.length/2)]), p95:round(sorted[Math.ceil(sorted.length*.95)-1])};
}
function launch(command,args,cwd) {
  const child=spawn(command,args,{cwd,env,stdio:"ignore",windowsHide:true});
  jobs.push(child);
  return child;
}
async function ready(url) {
  for(let i=0;i<100;i++){
    try { if((await fetch(url,{signal:AbortSignal.timeout(1000)})).ok)return; }catch{}
    await new Promise(r=>setTimeout(r,300));
  }
  throw new Error("Local benchmark service unavailable");
}
async function vacant(url) {
  try { await fetch(url,{signal:AbortSignal.timeout(600)}); return false; } catch { return true; }
}
async function request(path,body,expected=200) {
  const start=performance.now();
  const response=await fetch(backend+path,{method:body===undefined?"GET":"POST",
    headers:body===undefined?undefined:{"content-type":"application/json"},body:body===undefined?undefined:JSON.stringify(body)});
  const json=await response.json();
  assert.equal(response.status,expected,path);
  return {ms:performance.now()-start,json};
}
function rssTree(pid) {
  if(process.platform==="win32"){
    const code='$root='+pid+';$all=Get-CimInstance Win32_Process;$ids=@($root); do {$next=@($all | Where-Object {$ids -contains $_.ParentProcessId -and $ids -notcontains $_.ProcessId} | ForEach-Object ProcessId);$ids+=$next} while($next.Count -gt 0); ((Get-Process -Id $ids -ErrorAction SilentlyContinue | Measure-Object WorkingSet64 -Sum).Sum/1MB)';
    const result=spawnSync("powershell.exe",["-NoProfile","-Command",code],{encoding:"utf8",windowsHide:true});
    const value=Number(result.stdout.trim().replace(",",".")); return result.status===0&&Number.isFinite(value)?round(value):null;
  }
  const result=spawnSync("ps",["-o","rss=","-p",String(pid)],{encoding:"utf8"});
  return result.status===0?round(Number(result.stdout.trim())/1024):null;
}
try{
  assert.ok(await vacant(backend+"/health")&&await vacant(frontend),"Benchmark ports must be free");
  const migration=spawnSync(python,["-m","alembic","upgrade","head"],{cwd:api,env,encoding:"utf8",windowsHide:true});
  assert.equal(migration.status,0,"Benchmark migration failed");
  const apiJob=launch(python,["-m","uvicorn","nabz.main:app","--host","127.0.0.1","--port","8010"],api);
  const webJob=launch(process.execPath,[require.resolve("next/dist/bin/next"),"start","--hostname","127.0.0.1","--port","3010"],web);
  await ready(backend+"/health");await ready(frontend);
  browser=await chromium.launch({channel:process.env.NABZ_PLAYWRIGHT_CHANNEL||"chrome",headless:true});
  const loads=[];
  for(let i=0;i<3;i++){
    const context=await browser.newContext({viewport:{width:1280,height:900}});
    const page=await context.newPage();
    const start=performance.now();
    await page.goto(frontend+"/asha",{waitUntil:"load"});
    await page.getByRole("button",{name:"Create encounter"}).waitFor();
    const readyMs=performance.now()-start;
    const timings=await page.evaluate(()=>{
      const nav=performance.getEntriesByType("navigation")[0];
      const js=performance.getEntriesByType("resource").filter(r=>r.name.includes("/_next/static/")&&r.name.endsWith(".js"));
      return {document_load_ms:nav.loadEventEnd, page_js_encoded_bytes:js.reduce((sum,r)=>sum+r.encodedBodySize,0),page_js_resources:js.length};
    });
    loads.push({ready_ms:round(readyMs),...timings});
    await context.close();
  }
  const health=[], decisions=[], samples=[], sampleCompute=[];
  for(let i=0;i<35;i++){
    const a=await request("/health");
    const created=await request("/api/v1/sessions",{simulated:true,age_group:"adult_18_64"},201);
    const turn=await request("/api/v1/triage/turn",{session_id:created.json.session_id,expected_revision:0,updates:[{symptom_id:"severe_breathing_difficulty",answer:"yes"}]});
    assert.equal(turn.json.decision.final_urgency,"EMERGENCY");
    if(i>=5){health.push(a.ms);decisions.push(turn.ms);}
  }
  const research=await request("/api/v1/research/report");
  const sample=research.json.status.samples?.[0]?.sample_id;
  let sampleStatus="NOT EVALUATED";
  if(sample){
    for(let i=0;i<35;i++){
      const result=await request("/api/v1/research/sample",{simulated:true,sample_id:sample});
      sampleStatus=result.json.status;
      if(i>=5){samples.push(result.ms);if(typeof result.json.elapsed_ms==="number")sampleCompute.push(result.json.elapsed_ms);}
    }
  }
  const invalid=await request("/api/v1/sessions",{simulated:false},422);
  const queryCode="import sqlite3,time,statistics,json,sys; c=sqlite3.connect(sys.argv[1]); q='SELECT sequence,current_hash FROM triage_audit_events ORDER BY sequence DESC LIMIT 1'; c.execute(q).fetchone(); t=[]; exec('for _ in range(1000):\\n s=time.perf_counter_ns(); c.execute(q).fetchone(); t.append((time.perf_counter_ns()-s)/1e6)'); print(json.dumps(dict(n=len(t),median_ms=statistics.median(t),p95_ms=sorted(t)[949],plan=c.execute('EXPLAIN QUERY PLAN '+q).fetchall())))";
  const db=spawnSync(python,["-c",queryCode,database],{encoding:"utf8",windowsHide:true});
  assert.equal(db.status,0,"SQLite query measurement failed");
  const report={stage,measured_at:new Date().toISOString(),platform:platform(),cpu:cpus()[0].model,logical_cpus:cpus().length,ram_gib:round(totalmem()/2**30),browser:browser.version(),
    conditions:"Production Next.js and Uvicorn, fresh isolated SQLite, 3 fresh browser contexts, 5 warm-ups and 30 sequential HTTP requests per endpoint. Page JS bytes exclude SW background precache; RSS is warmed process-tree working set on Windows.",
    asha_cold_loads:loads,asha_ready_ms:summary(loads.map(x=>x.ready_ms)),asha_page_js_bytes:summary(loads.map(x=>x.page_js_encoded_bytes)),
    health_http_ms:summary(health),decision_http_ms:summary(decisions),invalid_request_status:422,invalid_request_ms:round(invalid.ms),research_sample_status:sampleStatus,
    model_sample_http_ms:samples.length?summary(samples):null,model_compute_ms:sampleCompute.length?summary(sampleCompute):null,
    warmed_api_rss_mib:rssTree(apiJob.pid),warmed_web_rss_mib:rssTree(webJob.pid),sqlite_latest_audit_query:JSON.parse(db.stdout)};
  const path=resolve("eval/phase8_performance.json");
  let previous={};try{previous=JSON.parse(await readFile(path,"utf8"));}catch{}
  previous[stage]=report;
  await writeFile(path,JSON.stringify(previous,null,2)+"\n");
  console.log(JSON.stringify(report,null,2));
}finally{
  if(browser)await browser.close();
  for(const job of jobs.reverse()){
    if(job.exitCode===null&&job.signalCode===null){
      if(process.platform==="win32")spawnSync("taskkill.exe",["/PID",String(job.pid),"/T","/F"],{stdio:"ignore",windowsHide:true});
      else job.kill();
    }
  }
  const target=await realpath(temporary);
  if(dirname(target)===data&&basename(target).startsWith("phase8-perf-"))await rm(target,{recursive:true,force:true});
}
