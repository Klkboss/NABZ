"use client";

import { useEffect, useState } from "react";
import { BarChart3, FlaskConical, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { assistStatus } from "@/lib/assist-client";
import type { AssistStatus } from "@/lib/assist-contract";
import {
  predictionResponse, researchEnvelope, type ResearchEnvelope, type ResearchPrediction,
  type ModelReport, type SafetyReport, type ResearchReport,
} from "@/lib/research-contract";
import { cn } from "@/lib/utils";

const pending = "NOT EVALUATED";
const percent = (value: number | null | undefined) => value == null ? pending : `${(100 * value).toFixed(2)}%`;
const decimal = (value: number | null | undefined, digits = 3) => value == null ? pending : value.toFixed(digits);
const count = (value: number | null | undefined) => value == null ? pending : value.toLocaleString("en-IN");
const millis = (value: number | null | undefined) => value == null ? pending : `${value.toFixed(2)} ms`;
const field = "min-h-12 w-full min-w-0 max-w-full rounded-lg border border-border bg-card px-3 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-ring";

function Metric({ label, value, detail, good }: { label: string; value: string; detail?: string; good?: boolean }) {
  return <Card className="min-w-0 space-y-1 p-4">
    <p className="text-sm font-semibold text-muted-foreground">{label}</p>
    <p className={cn("break-words text-2xl font-bold tracking-tight", good === true ? "text-success" : good === false ? "text-danger" : "text-primary")}>{value}</p>
    {detail && <p className="text-xs leading-5 text-muted-foreground">{detail}</p>}
  </Card>;
}

function Matrix({ labels, cells, caption }: { labels: string[]; cells: number[][]; caption: string }) {
  return <div className="max-h-[400px] max-w-full overflow-auto rounded-lg border border-border" tabIndex={0} aria-label={caption}>
    <table className="w-full border-collapse text-xs">
      <caption className="sr-only">{caption}. Rows expected, columns observed.</caption>
      <thead><tr className="bg-muted">
        <th scope="col" className="sticky left-0 top-0 z-20 bg-muted p-2 text-left">Expected / observed</th>
        {labels.map(label => <th key={label} scope="col" className="sticky top-0 z-10 min-w-14 bg-muted p-2 text-center" title={label}>
          {labels.length > 12 ? labels.indexOf(label) + 1 : label}
        </th>)}
      </tr></thead>
      <tbody>{cells.map((row, index) => {
        const total = row.reduce((sum, value) => sum + value, 0);
        return <tr key={labels[index]}>
          <th scope="row" className="sticky left-0 bg-card px-2 py-2 text-left font-semibold">{labels.length > 12 ? `${index + 1}. ` : ""}{labels[index]}</th>
          {row.map((value, column) => <td key={column} aria-label={`${labels[index]} to ${labels[column]}: ${value}`}
            title={`${labels[index]} → ${labels[column]}: ${value}`}
            className={cn("border-l border-t border-border p-2 text-center tabular-nums", value > 0 && "font-semibold")}
            style={{ backgroundColor: total ? `color-mix(in srgb, var(--primary) ${Math.min(27, 27 * value / total)}%, var(--card))` : "var(--card)" }}>{value}</td>)}
        </tr>;
      })}</tbody>
    </table>
  </div>;
}

function ModelComparison({ report }: { report: ModelReport }) {
  const [selected, setSelected] = useState(report.provider_model);
  const active = report.models.find(model => model.name === selected) ?? report.models[0];
  return <Card className="min-w-0 space-y-4 p-4 sm:p-6">
    <div className="flex items-center gap-2"><BarChart3 className="text-primary" size={23} aria-hidden="true" /><h3 className="text-xl font-bold">Model comparison</h3></div>
    <p className="text-sm leading-6 text-muted-foreground">Held-out synthetic ground-truth pathology ranking. Training and validation samples stay within their official splits. Provider selected using validation macro F1 among native-format models.</p>
    <div className="grid gap-3 md:grid-cols-3">
      {report.models.map(model => <div key={model.name} className="min-w-0 space-y-3 rounded-xl border border-border p-4">
        <p className="text-sm font-bold">{model.name}</p>
        <p className="text-3xl font-bold text-primary">{percent(model.test.accuracy)}</p><p className="text-xs text-muted-foreground">Test accuracy</p>
        {[["Macro F1", model.test.f1_macro], ["Top-3 accuracy", model.test.top3_accuracy]] .map(([label, value]) => <div key={label}>
          <div className="flex justify-between gap-2 text-xs"><span>{label}</span><strong>{percent(Number(value))}</strong></div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${Number(value) * 100}%` }} /></div>
        </div>)}
        <p className="text-xs text-muted-foreground">Median inference {millis(model.latency.median_ms)}</p>
      </div>)}
    </div>
    <div className="max-w-full overflow-x-auto rounded-lg border border-border" tabIndex={0} aria-label="Complete model metrics">
      <table className="min-w-[520px] w-full text-left text-sm">
        <thead className="bg-muted"><tr><th className="p-3" scope="col">Measured metric</th>{report.models.map(m => <th key={m.name} className="p-3" scope="col">{m.name}</th>)}</tr></thead>
        <tbody>{[
          ["Validation macro F1", ...report.models.map(m => percent(m.validation.f1_macro))],
          ["Test macro precision", ...report.models.map(m => percent(m.test.precision_macro))],
          ["Test macro recall", ...report.models.map(m => percent(m.test.recall_macro))],
          ["Test top-5 accuracy", ...report.models.map(m => percent(m.test.top5_accuracy))],
          ["Log loss", ...report.models.map(m => decimal(m.test.log_loss))],
          ["Multiclass Brier", ...report.models.map(m => decimal(m.test.brier_multiclass))],
          ["10-bin ECE", ...report.models.map(m => decimal(m.test.ece_10_bins))],
          ["Threshold coverage", ...report.models.map(m => percent(m.test.coverage))],
          ["Accepted accuracy", ...report.models.map(m => percent(m.test.accepted_accuracy))],
          ["Inference p95", ...report.models.map(m => millis(m.latency.p95_ms))],
          ["Model artifact", ...report.models.map(m => `${(m.artifact_bytes / 1024).toFixed(1)} KiB`)],
          ["Fit time", ...report.models.map(m => `${m.fit_seconds.toFixed(2)} s`)],
        ].map(([label, ...values]) => <tr key={label} className="border-t border-border"><th scope="row" className="p-3 text-sm font-semibold">{label}</th>{values.map((value, i) => <td key={i} className="p-3 tabular-nums">{value}</td>)}</tr>)}</tbody>
      </table>
    </div>
    <details>
      <summary className="min-h-11 font-bold text-primary">Pathology confusion matrices</summary>
      <label className="mb-3 block max-w-md space-y-1 text-sm font-semibold">Confusion matrix model
        <select aria-label="Confusion matrix model" className={field} value={active.name} onChange={event => setSelected(event.target.value)}>
          {report.models.map(m => <option key={m.name}>{m.name}</option>)}
        </select>
      </label>
      <Matrix labels={report.labels} cells={active.test.confusion_matrix} caption={`${active.name} test confusion matrix`} />
    </details>
  </Card>;
}

function SafetyEvidence({ report, crisis }: { report: SafetyReport; crisis: ResearchReport["crisis"] }) {
  const summary = report.overall;
  const [language, setLanguage] = useState("all");
  const [traceId, setTraceId] = useState("");
  const rows = report.turn_results.filter(row => language === "all" || row.language === language);
  const trace = rows.find(row => `${row.case_id}:${row.turn}` === traceId) ?? rows[0];
  return <section className="min-w-0 space-y-4" aria-labelledby="independent-evaluation">
    <h3 id="independent-evaluation" className="flex items-center gap-2 text-xl font-bold"><ShieldCheck size={23} className="text-primary" aria-hidden="true" />Independent synthetic safety evaluation</h3>
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Metric label="Emergency recall" value={percent(summary.emergency_recall)} detail={`${summary.emergency_expected} emergency turns · target 100%`} good={summary.emergency_recall === null ? undefined : summary.emergency_recall === 1} />
      <Metric label="Under-triage" value={percent(summary.under_triage_rate)} detail={`${summary.under_triage_count} / ${summary.urgency_labelled_turns} · target ≤2%`} good={summary.under_triage_rate === null ? undefined : summary.under_triage_rate <= .02} />
      <Metric label="Over-triage" value={percent(summary.over_triage_rate)} detail={`${summary.over_triage_count} / ${summary.urgency_labelled_turns} urgency-labelled turns`} />
      <Metric label="Abstention" value={percent(summary.abstention_rate)} detail={`${summary.abstention_count} review-only / ${summary.valid_expected_turns} valid expected turns`} />
      <Metric label="Independent cases" value={count(report.cases + (crisis?.cases ?? 0))} detail={`${report.cases} API cases, ${crisis ? `${crisis.cases} crisis cases` : pending}`} />
      <Metric label="API turn latency" value={millis(summary.median_ms)} detail={`p95 ${millis(summary.p95_ms)} · ${summary.turns} turns`} />
      <Metric label="Crisis bypasses" value={crisis ? count(crisis.bypasses) : pending} detail={crisis ? `${crisis.executions} browser executions · target 0` : "Target 0"} good={crisis ? crisis.bypasses === 0 && crisis.errors === 0 : undefined} />
      <Metric label="Engine version" value={report.rule_engine_version} detail={`${report.passed_cases}/${report.cases} API scenarios matched`} />
    </div>
    <p className="text-sm text-muted-foreground">{report.measurement}. These are curated engineering scenarios with unreviewed expected actions. Emergency abstention counts as a missed emergency.</p>
    <div className="grid min-w-0 gap-4 xl:grid-cols-2">
      <Card className="min-w-0 space-y-3 p-4 sm:p-5">
        <h4 className="font-bold">Safety confusion matrix</h4>
        <Matrix labels={summary.confusion_labels} cells={summary.confusion_matrix} caption="Safety evaluation confusion matrix" />
      </Card>
      <Card className="min-w-0 space-y-3 p-4 sm:p-5">
        <h4 className="font-bold">Performance by input language</h4>
        <div className="max-w-full overflow-x-auto" tabIndex={0} aria-label="Language performance table">
          <table className="w-full min-w-[430px] text-left text-sm"><thead className="bg-muted"><tr>
            {["Input", "Turns", "Emergency recall", "Under / over", "Abstention"].map(label => <th key={label} scope="col" className="p-2">{label}</th>)}
          </tr></thead><tbody>{Object.entries(report.by_language).map(([key, value]) => <tr key={key} className="border-t border-border">
            <th scope="row" className="p-2 capitalize">{key}</th><td className="p-2">{value.turns}</td>
            <td className="p-2">{percent(value.emergency_recall)} ({value.emergency_expected})</td>
            <td className="p-2">{percent(value.under_triage_rate)} / {percent(value.over_triage_rate)}</td>
            <td className="p-2">{percent(value.abstention_rate)}</td>
          </tr>)}</tbody></table>
        </div>
      </Card>
    </div>
    <Card className="min-w-0 space-y-3 p-4 sm:p-6">
      <h4 className="font-bold">Independent case safety trace</h4>
      <div className="grid gap-3 sm:grid-cols-[180px_minmax(0,1fr)]">
        <label className="min-w-0 space-y-1 text-sm font-semibold">Input language
          <select className={field} value={language} onChange={event => { setLanguage(event.target.value); setTraceId(""); }}>
            {["all", ...Object.keys(report.by_language)].map(key => <option key={key}>{key}</option>)}
          </select>
        </label>
        <label className="min-w-0 space-y-1 text-sm font-semibold">Fictional case turn
          <select className={field} value={trace ? `${trace.case_id}:${trace.turn}` : ""} onChange={event => setTraceId(event.target.value)}>
            {rows.map(row => <option key={`${row.case_id}:${row.turn}`} value={`${row.case_id}:${row.turn}`}>{row.case_id} · {row.turn} · {row.description}</option>)}
          </select>
        </label>
      </div>
      {trace && <div className="space-y-3 rounded-xl bg-muted p-4" data-testid="independent-safety-trace">
        <p className="font-bold">{trace.case_id} · {trace.description}</p>
        <div className="flex flex-wrap gap-2 text-sm font-semibold">
          <span className="rounded-lg bg-card p-2">Expected {trace.expected}</span>
          <span className={cn("rounded-lg p-2", trace.passed ? "bg-success-surface text-success" : "bg-danger-surface text-danger")}>Observed {trace.observed}</span>
          <span className="rounded-lg bg-card p-2">Human review {trace.actual_review === null ? pending : trace.actual_review ? "required" : "clear"}</span>
        </div>
        <dl className="grid gap-2 text-sm sm:grid-cols-2">
          <div><dt className="font-semibold">Matched rules</dt><dd className="break-words">{trace.matched_rules.join(" · ") || "None"}</dd></div>
          <div><dt className="font-semibold">Retained rules</dt><dd className="break-words">{trace.retained_rules.join(" · ") || "None"}</dd></div>
          <div><dt className="font-semibold">Review reasons</dt><dd className="break-words">{trace.review_reasons.join(" · ") || "None"}</dd></div>
          <div><dt className="font-semibold">HTTP and latency</dt><dd>{trace.http_status} · {millis(trace.latency_ms)}</dd></div>
        </dl>
      </div>}
    </Card>
  </section>;
}

export function ResearchDashboard() {
  const [envelope, setEnvelope] = useState<ResearchEnvelope | null>(null);
  const [assistance, setAssistance] = useState<AssistStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [sample, setSample] = useState("");
  const [prediction, setPrediction] = useState<ResearchPrediction | null>(null);
  const [predicting, setPredicting] = useState(false);
  const [predictionError, setPredictionError] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      fetch("/api/research/report", { cache: "no-store", signal: AbortSignal.timeout(15000) }).then(async res => {
        if (!res.ok) throw new Error("Report unavailable");
        return researchEnvelope.parse(await res.json());
      }),
      assistStatus(),
    ]).then(([report, assist]) => {
      if (!active) return;
      setEnvelope(report.status === "fulfilled" ? report.value : null);
      setAssistance(assist.status === "fulfilled" ? assist.value : null);
      setSample(report.status === "fulfilled" ? report.value.status.samples[0]?.sample_id ?? "" : "");
      setFailed(report.status === "rejected");
      setLoading(false);
    });
    return () => { active = false; };
  }, [refresh]);

  async function predict() {
    if (!sample || predicting) return;
    setPredicting(true);
    setPrediction(null);
    setPredictionError(false);
    try {
      const response = await fetch("/api/research/sample", {
        method: "POST", headers: { "Content-Type": "application/json" }, cache: "no-store",
        body: JSON.stringify({ simulated: true, sample_id: sample }), signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) throw new Error("Research provider unavailable");
      setPrediction(predictionResponse.parse(await response.json()));
    } catch { setPredictionError(true); }
    finally { setPredicting(false); }
  }
  const report = envelope?.report;
  return <section id="research-evidence" lang="en" className="mb-8 min-w-0 space-y-5 scroll-mt-24" aria-labelledby="research-heading">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 id="research-heading" className="text-2xl font-bold tracking-tight">Phase 6 research evidence</h2>
        <p className="mt-1 text-sm text-muted-foreground">Synthetic benchmark and independent engineering safety evaluation. This research prototype lacks clinical validation.</p></div>
      <Button variant="outline" disabled={loading || predicting} onClick={() => { setLoading(true); setFailed(false); setPrediction(null); setRefresh(n => n + 1); }}>Refresh research evidence</Button>
    </header>
    {loading && <p role="status" className="font-semibold text-primary">Loading research evidence…</p>}
    {failed && <p role="alert" className="rounded-xl bg-warning-surface p-4 text-warning">Research report unavailable. Metrics are NOT EVALUATED.</p>}
    {!loading && !report && !failed && <Card className="p-5 font-semibold">{pending}</Card>}
    {report && <>
      <Card className="min-w-0 space-y-3 p-4 sm:p-6">
        <h3 className="text-xl font-bold">Dataset provenance and measurement</h3>
        <div className="grid gap-3 sm:grid-cols-3">
          <Metric label="Official records counted" value={count(report.model?.official_total_records)} detail="Complete official archives scanned" />
          <Metric label="Pathologies / evidences" value={`${report.dataset.published_pathologies} / ${report.dataset.published_evidences}`} detail="Synthetic DDXPlus catalog" />
          <Metric label="Research provider" value={envelope.status.state === "available" ? envelope.status.provider : pending} detail={envelope.status.state === "available" ? "Local verified native-format artifact" : "Artifact unavailable"} />
        </div>
        <p className="text-sm font-semibold">{report.dataset.dataset} · version {report.dataset.version} · {report.dataset.license} · checked {report.dataset.source_checked_on}</p>
        <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm font-semibold text-primary">
          <a className="inline-flex min-h-11 items-center underline" href={report.dataset.official_source} target="_blank" rel="noreferrer">Official dataset</a>
          <a className="inline-flex min-h-11 items-center underline" href={report.dataset.license_url} target="_blank" rel="noreferrer">License</a>
          <a className="inline-flex min-h-11 items-center underline" href={report.dataset.paper_url} target="_blank" rel="noreferrer">NeurIPS paper</a>
        </div>
        <p className="text-sm text-muted-foreground">Assistance provider {assistance ? `${assistance.ai_provider} (${assistance.ai_configured ? "configured" : "unconfigured"})` : pending} · Speech provider {assistance ? assistance.speech_provider : pending}</p>
        {report.model && <>
          <p className="text-sm font-semibold">{report.model.benchmark_scope} · seed {report.model.seed} · {report.model.threads} CPU threads · {report.model.feature_count} features</p>
          <div className="max-w-full overflow-x-auto" tabIndex={0} aria-label="Official and benchmark split counts"><table className="min-w-[390px] w-full text-left text-sm">
            <thead className="bg-muted"><tr>{["Split", "Official", "Sampled", "Used", "Overlap excluded"].map(label => <th scope="col" key={label} className="p-2">{label}</th>)}</tr></thead>
            <tbody>{Object.entries(report.model.profile).map(([name, split]) => <tr key={name} className="border-t border-border"><th scope="row" className="p-2">{name}</th><td className="p-2">{count(split.official_records)}</td><td className="p-2">{count(split.sampled)}</td><td className="p-2">{count(split.used)}</td><td className="p-2">{count(split.excluded_cross_split_feature_duplicates)}</td></tr>)}</tbody>
          </table></div>
          <p className="break-words text-xs leading-5 text-muted-foreground">{String(report.model.conditions.platform)} · Python {String(report.model.conditions.python)} · {String(report.model.conditions.logical_cpus)} logical CPUs · {String(report.model.conditions.measured_at)}</p>
        </>}
      </Card>
      {report.model ? <ModelComparison report={report.model} /> : <Card className="p-4"><h3 className="font-bold">Model comparison</h3><p>{pending}</p></Card>}
      <Card className="space-y-3 p-4 sm:p-6">
        <h3 className="flex items-center gap-2 text-xl font-bold"><FlaskConical size={22} className="text-primary" aria-hidden="true" />Fictional model inference</h3>
        <p className="text-sm leading-6 text-muted-foreground">Server-owned synthetic examples. Model probabilities are experimental pathology scores and have no authority over urgency.</p>
        {envelope.status.state === "available" ? <>
          <label className="block max-w-lg space-y-1 text-sm font-semibold">Research sample
            <select className={field} value={sample} disabled={predicting} onChange={event => { setSample(event.target.value); setPrediction(null); }}>
              {envelope.status.samples.map(item => <option key={item.sample_id} value={item.sample_id}>{item.description}</option>)}
            </select>
          </label>
          <Button disabled={predicting || !sample} onClick={() => void predict()}>{predicting ? "Running research inference…" : "Run research sample"}</Button>
          {predictionError && <p role="alert" className="text-warning">Research inference unavailable.</p>}
          {prediction && <div data-testid="research-prediction" className="space-y-2 rounded-lg bg-muted p-4">
            <p className="font-bold">{prediction.status === "abstained" ? `Abstained · ${prediction.reason?.replaceAll("_", " ")}` : "Experimental ranked pathologies"}</p>
            {prediction.candidates.map(candidate => <div className="flex justify-between gap-3 text-sm" key={candidate.pathology}><span>{candidate.pathology}</span><strong>{percent(candidate.probability)}</strong></div>)}
            <p className="text-sm text-muted-foreground">{prediction.provider} · {millis(prediction.elapsed_ms)}</p>
          </div>}
        </> : <p className="font-semibold">{pending} · local model artifact unavailable</p>}
      </Card>
      {report.safety ? <SafetyEvidence report={report.safety} crisis={report.crisis} /> : <Card className="p-4"><h3 className="font-bold">Independent safety evaluation</h3><p>{pending}</p></Card>}
    </>}
  </section>;
}
