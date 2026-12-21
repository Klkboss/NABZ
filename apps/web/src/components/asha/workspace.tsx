"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Download, RefreshCw, Wifi, WifiOff, ClipboardList, Users, CloudUpload } from "lucide-react";
import { usePreferences } from "@/components/preferences";
import { SafetyNotice } from "@/components/safety-notice";
import { Button } from "@/components/ui/button";
import { catalog, resultSchema, scenarioFor } from "@/lib/asha/contract";
import { change, createDraft, enqueue, type Workspace, type Encounter } from "@/lib/asha/store";
import { symptomLabel, ageLabels } from "@/lib/symptom-catalog";

type InstallEvent = Event & { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> };
const panel = "rounded-2xl border border-border bg-card p-4 sm:p-6";
const control = "min-h-11 w-full rounded-lg border border-border bg-background px-3 py-2";
const hindiNames: Record<string, string> = {
  "emergency-breathing": "काल्पनिक अत्यधिक साँस लेने में कठिनाई",
  "urgent-breathlessness": "काल्पनिक असामान्य साँस फूलना",
  "soon-worsening": "काल्पनिक बढ़ते नाक के लक्षण",
  "incomplete-information": "काल्पनिक अधूरी जानकारी",
};

export function AshaWorkspace() {
  const { locale } = usePreferences();
  const tr = (en: string, hi: string) => locale === "hi" ? hi : en;
  const [workspace, setWorkspace] = useState<Workspace>();
  const [online, setOnline] = useState<boolean | null>(null);
  const [cacheReady, setCacheReady] = useState(false);
  const [install, setInstall] = useState<InstallEvent>();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState(catalog.scenarios[0].scenario_id);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [consent, setConsent] = useState(false);
  const recovery = useRef(false);
  const syncing = useRef(false);
  const hasQueued = useRef(false);
  useEffect(() => {
    hasQueued.current = workspace?.records.some(r => r.queue.length > 0 && r.error !== "conflict" && r.error !== "unsupported") ?? false;
  }, [workspace]);
  const refresh = useCallback(async () => {
    try { setWorkspace(await change()); }
    catch { setMessage("Local storage unavailable / स्थानीय संग्रह उपलब्ध नहीं"); }
  }, []);
  const mutate = async (action: (state: Workspace) => void) => {
    try { setWorkspace(await change(action)); setMessage(""); }
    catch { setMessage("Local operation failed / स्थानीय कार्रवाई विफल"); }
  };
  const synchronize = useCallback(async () => {
    if (syncing.current || !recovery.current || !navigator.onLine) return;
    syncing.current = true;
    setBusy(true);
    setMessage("");
    try {
      while (recovery.current) {
        const eligible = (r: Encounter) => r.queue.length > 0 && r.error !== "conflict" && r.error !== "unsupported";
        const state = await change(current => {
          for (const r of current.records.filter(eligible).slice(0, 25)) r.attempted = true;
        });
        const operations = state.records.filter(eligible).flatMap(r => r.queue.slice(0, 1)).slice(0, 25);
        if (!operations.length || !recovery.current) { setWorkspace(state); break; }
        try {
          const response = await fetch("/api/asha/sync", {
            method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + state.capability },
            body: JSON.stringify({ encounters: operations }), signal: AbortSignal.timeout(12000), cache: "no-store",
          });
          if (!response.ok) throw new Error("Sync failed");
          const { results } = resultSchema.parse(await response.json());
          if (results.length !== operations.length || operations.some(op => results.filter(r => r.operation_id === op.operation_id && r.encounter_id === op.encounter_id).length !== 1)) throw new Error("Invalid response");
          setWorkspace(await change(current => {
            for (const result of results) {
              const record = current.records.find(r => r.id === result.encounter_id);
              if (!record || record.queue[0]?.operation_id !== result.operation_id) continue;
              if (result.status === "synced") {
                record.queue.shift();
                delete record.error;
                if (record.referral === "deleted" && !record.queue.length) current.records = current.records.filter(r => r.id !== record.id);
              } else record.error = result.status;
            }
          }));
        } catch {
          setWorkspace(await change(current => {
            for (const record of current.records) if (operations.some(op => op.operation_id === record.queue[0]?.operation_id)) record.error = "retry";
          }));
          setMessage("Synchronization failed. Retry queued operations. / समन्वयन विफल। पुनः प्रयास करें।");
          break;
        }
      }
    } catch { setMessage("Local storage unavailable / स्थानीय संग्रह उपलब्ध नहीं"); }
    finally { syncing.current = false; setBusy(false); }
  }, []);
  useEffect(() => {
    void Promise.resolve().then(refresh);
    const update = () => { setOnline(navigator.onLine); if (navigator.onLine && recovery.current) void synchronize(); };
    const prompt = (event: Event) => { event.preventDefault(); setInstall(event as InstallEvent); };
    const installed = () => setInstall(undefined);
    void Promise.resolve().then(update);
    // A foreground retry also handles missed online events after a cached reload.
    const retryTimer = window.setInterval(() => {
      setOnline(navigator.onLine);
      if (navigator.onLine && recovery.current && hasQueued.current) void synchronize();
    }, 8000);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    window.addEventListener("focus", refresh);
    window.addEventListener("beforeinstallprompt", prompt);
    window.addEventListener("appinstalled", installed);
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.getRegistration("/").then(async registration => {
        if (registration?.active) setCacheReady(true);
        if (!navigator.onLine && registration?.active) return;
        await navigator.serviceWorker.register("/sw.js");
        await navigator.serviceWorker.ready;
        setCacheReady(true);
      }).catch(() => setMessage("Offline shell unavailable / ऑफ़लाइन ऐप उपलब्ध नहीं"));
    }
    return () => {
      window.clearInterval(retryTimer);
      window.removeEventListener("online", update); window.removeEventListener("offline", update);
      window.removeEventListener("focus", refresh); window.removeEventListener("beforeinstallprompt", prompt);
      window.removeEventListener("appinstalled", installed);
      recovery.current = false;
    };
  }, [refresh, synchronize]);

  const records = workspace?.records ?? [];
  const active = records.filter(r => r.referral !== "deleted");
  const pending = active.filter(r => r.referral === "pending").length;
  const synced = active.filter(r => r.revision > 0 && !r.queue.length).length;
  const queue = records.reduce((n, r) => n + r.queue.length, 0);
  const shown = records.filter(r => (filter === "all" || (filter === "queued" ? r.queue.length > 0 : r.referral === filter))
    && [r.id, r.scenario_id, scenarioFor(r)?.description, hindiNames[r.scenario_id], r.referral].join(" ").toLowerCase().includes(search.trim().toLowerCase()));
  function updateRecord(record: Encounter, action: "confirm" | "complete" | "delete") {
    void mutate(state => {
      const r = state.records.find(item => item.id === record.id);
      if (!r || r.revision !== record.revision || r.referral !== record.referral) return;
      if (action === "confirm" && r.referral === "draft" && scenarioFor(r)) enqueue(r, "pending");
      if (action === "complete" && r.referral === "pending") enqueue(r, "completed");
      if (action === "delete") {
        if (!r.attempted || r.error === "conflict" || (r.error === "unsupported" && r.queue[0]?.revision === 1)) state.records = state.records.filter(item => item.id !== r.id);
        else if (r.error === "unsupported") {
          r.revision = r.queue[0].revision - 1;
          r.queue = [];
          delete r.error;
          enqueue(r, "deleted");
        } else if (r.referral !== "deleted") enqueue(r, "deleted");
      }
    });
  }
  return <div className="mx-auto max-w-[1280px] space-y-6 px-4 py-7 sm:px-8 sm:py-10">
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div><p className="font-semibold text-primary">{tr("Community health worker", "सामुदायिक स्वास्थ्य कार्यकर्ता")}</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">{tr("ASHA workspace", "आशा कार्यक्षेत्र")}</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">{tr("Manage fictional encounters and referrals on this device.", "इस डिवाइस पर काल्पनिक मामले और रेफ़रल प्रबंधित करें।")}</p></div>
      <div className="space-y-2 text-sm"><p role="status" className="flex items-center gap-2 font-semibold">{online === null ? null : online ? <Wifi size={18}/> : <WifiOff size={18}/>} {online === null ? tr("Checking connectivity", "कनेक्टिविटी जाँच रहे हैं") : online ? tr("Network connected", "नेटवर्क जुड़ा है") : tr("Offline mode", "ऑफ़लाइन मोड")}</p>
        <p>{cacheReady ? tr("Offline shell ready", "ऑफ़लाइन ऐप तैयार") : tr("Preparing offline shell", "ऑफ़लाइन ऐप तैयार हो रहा है")}</p>
        {install && <Button variant="outline" onClick={async () => { await install.prompt(); await install.userChoice; setInstall(undefined); }}>{tr("Install application", "ऐप इंस्टॉल करें")}</Button>}
        <p className="max-w-60 text-muted-foreground">{tr("Use your browser's install menu when available.", "उपलब्ध होने पर ब्राउज़र के इंस्टॉल मेनू का उपयोग करें।")}</p></div>
    </header>
    <SafetyNotice />
    {message && <p role="alert" className="rounded-lg border border-destructive p-3">{message}</p>}
    <section className={panel}>
      <h2 className="flex items-center gap-2 text-xl font-bold"><Users size={22}/>{tr("Supervisor overview", "पर्यवेक्षक अवलोकन")}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{tr("Actual counts for this browser workspace only.", "केवल इस ब्राउज़र कार्यक्षेत्र की वास्तविक गणना।")}</p>
      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
        {[[tr("Encounters", "मामले"), active.length], [tr("Pending assessments", "लंबित आकलन"), active.filter(r => r.referral === "draft").length], [tr("Pending referrals", "लंबित रेफ़रल"), pending], [tr("Synced cases", "सिंक मामले"), synced], [tr("Queued operations", "कतार में कार्य"), queue]].map(([label, value]) => <div key={label} className="rounded-xl bg-muted p-4"><p className="text-sm text-muted-foreground">{label}</p><strong className="mt-1 block text-3xl">{workspace ? value : "—"}</strong></div>)}
      </div>
      <p className="mt-3 text-sm">{tr("Unsynced cases", "असिंक मामले")}: {workspace ? active.length - synced : "—"}</p>
      <div className="mt-4 grid gap-2 sm:grid-cols-4">{["EMERGENCY", "URGENT", "SOON", "UNCLASSIFIED"].map(category => {
        const count = active.filter(r => r.referral !== "draft" && (scenarioFor(r)?.decision.final_urgency ?? "UNCLASSIFIED") === category).length;
        return <div key={category} className="rounded-lg border border-border p-3 text-sm"><p>{category}</p><strong>{workspace ? count : "—"}</strong></div>;
      })}</div>
    </section>
    <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
      <section className={panel}>
        <h2 className="flex items-center gap-2 text-xl font-bold"><ClipboardList size={22}/>{tr("New fictional encounter", "नया काल्पनिक मामला")}</h2>
        <p className="my-3 text-sm text-muted-foreground">{tr("Choose an exact versioned scenario. No names or real patient details. Confirm its fixed facts before assessment.", "संस्करणयुक्त निश्चित काल्पनिक मामला चुनें। कोई नाम या वास्तविक जानकारी नहीं। आकलन से पहले तथ्य पुष्ट करें।")}</p>
        <label htmlFor="asha-scenario" className="text-sm font-semibold">{tr("Scenario", "परिदृश्य")}</label>
        <select id="asha-scenario" className={control} value={selected} onChange={e => setSelected(e.target.value)}>{catalog.scenarios.map(s => <option value={s.scenario_id} key={s.scenario_id}>{locale === "hi" ? hindiNames[s.scenario_id] : s.description}</option>)}</select>
        <p className="my-3 text-xs text-muted-foreground">{catalog.version} / {catalog.rule_version}</p>
        <Button disabled={!workspace} onClick={() => void mutate(state => createDraft(state, selected))}>{tr("Create encounter", "मामला बनाएँ")}</Button>
      </section>
      <section className={panel}>
        <h2 className="flex items-center gap-2 text-xl font-bold"><CloudUpload size={22}/>{tr("Synchronization", "समन्वयन")}</h2>
        <p className="my-3 text-sm text-muted-foreground">{tr("Stored on this device in IndexedDB. Sync requires the local API connection. External speech and LLM services require their configured connections.", "इस डिवाइस के IndexedDB में संग्रहित। सिंक के लिए स्थानीय API कनेक्शन आवश्यक है। बाहरी वाणी और LLM सेवाओं को कनेक्शन चाहिए।")}</p>
        <label className="flex min-h-11 items-start gap-2 text-sm"><input type="checkbox" className="mt-1 size-5" checked={consent} onChange={e => { setConsent(e.target.checked); recovery.current = e.target.checked; }}/>{tr("Allow fictional queue transfer to the local server and retry on network recovery.", "स्थानीय सर्वर पर काल्पनिक कतार भेजने और नेटवर्क लौटने पर पुनः प्रयास की अनुमति दें।")}</label>
        <Button disabled={!workspace || !online || !consent || busy || !queue} onClick={() => void synchronize()}><RefreshCw size={17}/>{busy ? tr("Synchronizing…", "सिंक हो रहा है…") : tr("Sync / retry queue", "सिंक / पुनः प्रयास")}</Button>
      </section>
    </div>
    <section className={panel}>
      <h2 className="text-xl font-bold">{tr("Encounter history", "मामलों का इतिहास")}</h2>
      <div className="my-4 grid gap-3 sm:grid-cols-2">
        <label className="text-sm">{tr("Search by reference or scenario", "संदर्भ या परिदृश्य खोजें")}<input className={control} value={search} onChange={e => setSearch(e.target.value)}/></label>
        <label className="text-sm">{tr("Filter", "फ़िल्टर")}<select className={control} value={filter} onChange={e => setFilter(e.target.value)}>{[["all", "All", "सभी"], ["draft", "Pending assessment", "लंबित आकलन"], ["pending", "Pending referral", "लंबित रेफ़रल"], ["completed", "Referral completed", "रेफ़रल पूरा"], ["queued", "Queued", "कतार में"]].map(([v,en,hi]) => <option key={v} value={v}>{tr(en, hi)}</option>)}</select></label>
      </div>
      {!shown.length && <p className="text-muted-foreground">{tr("No matching encounters.", "कोई मिलते मामले नहीं।")}</p>}
      <div className="space-y-4">{shown.map(record => {
        const scenario = scenarioFor(record);
        const decision = scenario?.decision;
        return <article key={record.id} className="space-y-3 rounded-xl border border-border p-4" data-testid="asha-encounter">
          <div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><h3 className="font-bold">{locale === "hi" ? hindiNames[record.scenario_id] : scenario?.description ?? record.scenario_id}</h3><p className="break-all text-xs text-muted-foreground">{record.id} · {new Date(record.created_at).toLocaleString(locale)}</p></div><span className="rounded-lg bg-muted px-3 py-1 text-sm font-semibold">{record.error ?? (record.queue.length ? tr("Pending sync", "सिंक लंबित") : record.revision ? tr("Synced", "सिंक हुआ") : tr("Local draft", "स्थानीय मसौदा"))}</span></div>
          <p className="text-sm">{tr("Referral state", "रेफ़रल स्थिति")}: {record.referral}</p>
          {record.error && <p role="alert" className="text-sm text-destructive">{record.error === "conflict" ? tr("Conflict: server version preserved. Delete local copy only to discard.", "टकराव: सर्वर संस्करण सुरक्षित है। केवल स्थानीय प्रति हटाएँ।") : tr("Operation retained; retry or review the version.", "कार्रवाई सुरक्षित है; पुनः प्रयास या संस्करण की समीक्षा करें।")}</p>}
          {record.referral !== "deleted" && decision && <>
            <div className="rounded-lg bg-muted p-3 text-sm">
              <p className="font-semibold">{tr("Fixed fictional facts", "निश्चित काल्पनिक तथ्य")}</p>
              <p>{tr("Age group", "आयु समूह")}: {ageLabels[decision.age_group][locale]}</p>
              {decision.confirmed_facts.map(f => <p key={f.symptom_id}>{symptomLabel(f.symptom_id, locale)}: {f.state === "present" ? tr("Present", "उपस्थित") : f.state === "absent" ? tr("Absent", "अनुपस्थित") : tr("Uncertain", "अनिश्चित")} {f.severity ?? ""} {f.duration_hours !== null ? f.duration_hours + " h" : ""}</p>)}
              <p>{tr("Unanswered questions", "अनुत्तरित प्रश्न")}: {decision.unanswered_questions.length}</p>
              <p className="mt-2 font-bold">{tr("Simulated urgency", "काल्पनिक तात्कालिकता")}: {decision.final_urgency ?? "UNCLASSIFIED"}</p>
              {decision.human_review_required && <p className="font-semibold text-destructive">{tr("Human review required", "मानव समीक्षा आवश्यक")}</p>}
              {(decision.final_urgency === "EMERGENCY" || decision.final_urgency === "URGENT") && <p className="mt-2 font-semibold text-destructive">{tr("Escalation remains active regardless of sync or referral status. For a real emergency see the official support above.", "सिंक या रेफ़रल स्थिति से तात्कालिकता नहीं बदलती। वास्तविक आपात स्थिति में ऊपर आधिकारिक सहायता देखें।")}</p>}
              {decision.matched_rules.map(rule => <a key={rule.rule_id} href={rule.source.source_url} target="_blank" rel="noreferrer" className="block break-all text-primary underline">{rule.rule_id}</a>)}
            </div>
            <div className="flex flex-wrap gap-2">
              {record.referral === "draft" && <Button onClick={() => updateRecord(record, "confirm")}>{tr("Confirm fictional facts", "काल्पनिक तथ्य पुष्ट करें")}</Button>}
              {record.referral !== "draft" && <Button variant="outline" onClick={async () => { try { const { referralPdf } = await import("@/lib/asha/referral"); const pdf = await referralPdf(record, scenario); pdf.save("NABZ-referral-" + record.id + ".pdf"); } catch { setMessage("PDF generation failed / PDF बनाना विफल"); } }}><Download size={16}/>{tr("Referral PDF", "रेफ़रल PDF")}</Button>}
              {record.referral === "pending" && <Button variant="outline" onClick={() => updateRecord(record, "complete")}>{tr("Mark referral completed", "रेफ़रल पूरा चिह्नित करें")}</Button>}
            </div>
          </>}
          {!decision && <p role="alert">{tr("Unsupported catalog version. Human review required.", "असमर्थित संस्करण। मानव समीक्षा आवश्यक।")}</p>}
          {(record.referral !== "deleted" || record.error === "conflict") && <Button variant="outline" onClick={() => { if (window.confirm(tr("Delete this fictional encounter? Synced deletion is queued until the API is reachable.", "काल्पनिक मामला हटाएँ? सर्वर से हटाना कनेक्शन लौटने पर होगा।"))) updateRecord(record, "delete"); }}>{tr("Delete encounter", "मामला हटाएँ")}</Button>}
        </article>;
      })}</div>
    </section>
  </div>;
}
