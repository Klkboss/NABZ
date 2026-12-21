"use client";

import { useEffect, useRef, useState } from "react";
import { Activity, AlertCircle, ArrowRight, CheckCircle2, ClipboardCheck, FileCheck2, FlaskConical, LoaderCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { usePreferences } from "@/components/preferences";
import { SafetyNotice } from "@/components/safety-notice";
import { DecisionView, UrgencyBadge } from "@/components/assessment/decision-view";
import { fetchScenarios, fetchSystemHealth, runReplay } from "@/lib/triage-client";
import type { ReplayRequest, ReplayResponse, ScenarioCatalog, TurnResponse, VersionedHealth } from "@/lib/triage-contract";
import { cn } from "@/lib/utils";
import { ResearchDashboard } from "@/components/research-dashboard";

type TraceSelection = { scenarioId: string; turnNumber: number; observed: TurnResponse };

export function Dashboard() {
  const { t } = usePreferences();
  const [catalog, setCatalog] = useState<ScenarioCatalog | null>(null);
  const [health, setHealth] = useState<VersionedHealth | null>(null);
  const [loading, setLoading] = useState(true);
  const [failure, setFailure] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [evaluating, setEvaluating] = useState(false);
  const [evalError, setEvalError] = useState(false);
  const [run, setRun] = useState<ReplayResponse | null>(null);
  const [trace, setTrace] = useState<TraceSelection | null>(null);
  const traceHeading = useRef<HTMLHeadingElement>(null);
  const evaluationInFlight = useRef(false);

  useEffect(() => {
    let cancelled = false;
    Promise.allSettled([fetchScenarios(), fetchSystemHealth()]).then(([scenarios, status]) => {
      if (cancelled) return;
      setCatalog(scenarios.status === "fulfilled" ? scenarios.value : null);
      setHealth(status.status === "fulfilled" ? status.value : null);
      setFailure(scenarios.status === "rejected" || status.status === "rejected");
      setLoading(false);
    });
    return () => { cancelled = true; };
  }, [refresh]);

  async function evaluate(selection: ReplayRequest) {
    if (evaluationInFlight.current) return;
    evaluationInFlight.current = true;
    setEvaluating(true);
    setEvalError(false);
    setRun(null);
    setTrace(null);
    try {
      const result = await runReplay(selection);
      setRun(result);
      const observed = result.cases.flatMap((item) => item.turns.flatMap((turn, index) => turn.observed
        ? [{ scenarioId: item.scenario_id, turnNumber: index + 1, observed: turn.observed }]
        : []));
      setTrace(observed.at(-1) ?? null);
    } catch {
      setEvalError(true);
    } finally {
      evaluationInFlight.current = false;
      setEvaluating(false);
    }
  }

  function inspectTrace(selection: TraceSelection) {
    setTrace(selection);
    traceHeading.current?.focus();
  }

  const matches = run?.cases.filter((item) => item.passed).length;
  const totalTurns = run?.cases.reduce((total, item) => total + item.turns.length, 0);

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-8 sm:py-10">
      <header className="mb-7 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <span className="inline-flex items-center gap-2 rounded-full bg-muted px-3 py-1.5 text-xs font-bold text-primary"><FlaskConical size={16} aria-hidden="true" /> {t("fictionalOnly")}</span>
          <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">{t("dashboardTitle")}</h1>
          <p className="mt-2 max-w-2xl leading-relaxed text-muted-foreground">{t("dashboardIntro")}</p>
        </div>
        <Button disabled={loading || evaluating || !catalog} onClick={() => void evaluate({ kind: "suite" })} className="w-full shrink-0 sm:w-auto">
          {evaluating ? <LoaderCircle size={18} className="animate-spin" aria-hidden="true" /> : <FlaskConical size={18} aria-hidden="true" />}
          {t(evaluating ? "running" : "evaluate")}
        </Button>
      </header>

      <nav aria-label={t("dashboard")} className="mb-6 flex flex-wrap gap-2">
        {[
          ["#research-evidence", "ML & safety research"],
          ["#system-status", t("systemStatus")], ["#evaluation", t("evaluation")],
          ["#scenarios", t("scenarios")], ["#safety-trace", t("decisionTrace")],
        ].map(([href, label]) => <a key={href} href={href} className="inline-flex min-h-11 items-center rounded-lg border border-border bg-card px-3 text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-ring">{label}</a>)}
      </nav>

      <ResearchDashboard />
      <div className="grid items-start gap-5 lg:grid-cols-[0.9fr_1.1fr]">
        <Card id="system-status" className="scroll-mt-24 p-5 sm:p-6" aria-labelledby="system-heading">
          <div className="flex items-center justify-between gap-3">
            <h2 id="system-heading" className="flex items-center gap-2 text-xl font-bold"><Activity size={21} className="shrink-0 text-primary" aria-hidden="true" /> {t("systemStatus")}</h2>
            <Button variant="ghost" className="size-11 min-h-11 p-0" aria-label={t("checkConnection")} disabled={loading}
              onClick={() => { setLoading(true); setRefresh((value) => value + 1); }}><RefreshCw size={18} aria-hidden="true" /></Button>
          </div>
          {loading ? <p role="status" className="mt-4 text-muted-foreground">{t("checkingConnection")}</p> : health ? (
            <div className="mt-4">
              <div className={cn("flex items-center gap-2 rounded-xl p-3 font-semibold", health.status === "ok" ? "bg-success-surface text-success" : "bg-warning-surface text-warning")}>
                {health.status === "ok" ? <CheckCircle2 size={19} aria-hidden="true" /> : <AlertCircle size={19} aria-hidden="true" />}
                {health.status === "ok" ? t("systemsOperational") : t("serviceAttention")}
              </div>
              <dl className="mt-4 divide-y divide-border text-sm">
                {[[t("database"), health.database === "ready" ? t("ready") : t("unavailable")],
                  [t("apiVersion"), health.version], [t("ruleVersion"), health.rule_engine_version],
                  [t("catalogCount"), catalog?.scenarios.length.toString() ?? "—"],
                  [t("datasetVersion"), catalog?.dataset_version ?? "—"]].map(([label, value]) =>
                  <div key={label} className="flex justify-between gap-3 py-3"><dt className="text-muted-foreground">{label}</dt><dd className="font-semibold text-right break-words">{value}</dd></div>)}
              </dl>
            </div>
          ) : <p role="alert" className="mt-4 rounded-xl bg-warning-surface p-4 text-sm text-warning">{t("serviceError")}</p>}
          {failure && <p className="mt-3 text-sm leading-6 text-muted-foreground">{t("serviceError")}</p>}
        </Card>

        <Card id="evaluation" className="scroll-mt-24 p-5 sm:p-6" aria-labelledby="evaluation-heading">
          <h2 id="evaluation-heading" className="flex items-center gap-2 text-xl font-bold"><ClipboardCheck size={22} className="shrink-0 text-primary" aria-hidden="true" /> {t("evaluation")}</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{t("evalDisclaimer")}</p>
          {evaluating && <div role="status" className="mt-4 flex items-center gap-2 rounded-xl bg-muted p-4 font-semibold"><LoaderCircle className="animate-spin" size={20} aria-hidden="true" /> {t("running")}</div>}
          {evalError && <p role="alert" className="mt-4 rounded-xl bg-danger-surface p-4 text-danger">{t("serviceError")}</p>}
          {!run && !evaluating && !evalError && <div className="mt-4 rounded-xl border border-dashed border-border bg-background p-5 text-sm leading-6 text-muted-foreground">{t("noEvaluation")}</div>}
          {run && <>
            <div className="mt-4 grid grid-cols-3 gap-2">
              {[[t("casesCount"), run.cases.length], [t("passed"), matches], [t("turnsCount"), totalTurns]].map(([label, count]) => (
                <div key={label} className="min-w-0 rounded-xl bg-muted p-3"><p className="text-xs font-semibold text-muted-foreground">{label}</p><p className="mt-1 text-2xl font-bold text-primary">{count}</p></div>
              ))}
            </div>
            <ul className="mt-4 max-h-[28rem] space-y-2 overflow-y-auto pr-1">
              {run.cases.map((item) => (
                <li key={item.scenario_id}>
                  <details className="rounded-xl border border-border p-3">
                    <summary className="rounded-md focus-visible:outline-2 focus-visible:outline-ring">
                      <span className="inline-flex flex-wrap items-center gap-2">
                        <code className="break-all text-xs font-semibold">{item.scenario_id}</code>
                        <span className={cn("rounded-full px-2 py-1 text-xs font-bold", item.passed ? "bg-success-surface text-success" : "bg-danger-surface text-danger")}>{t(item.passed ? "passed" : "failed")}</span>
                      </span>
                    </summary>
                    <div className="mt-3 space-y-3">
                      {item.turns.map((turn, index) => (
                        <div key={index} className="rounded-lg bg-background p-3 text-sm">
                          <p className="font-semibold">{t("httpStatus")}: {turn.actual_status} · {t("expected")}: {turn.expected.http_status}</p>
                          {turn.observed ? <>
                            <div className="mt-2 flex flex-wrap items-center gap-2"><span>{t("observed")}</span><UrgencyBadge urgency={turn.observed.decision.final_urgency} /></div>
                            <div className="mt-2 flex flex-wrap items-center gap-2"><span>{t("expected")}</span><UrgencyBadge urgency={turn.expected.final_urgency} /></div>
                            <p className="mt-2 text-xs">{t("actualReview")}: {t(turn.observed.decision.human_review_required ? "yes" : "no")}</p>
                            <Button variant="outline" className="mt-3 w-full" aria-label={`${t("selectTrace")} — ${item.scenario_id} ${index + 1}`} onClick={() => inspectTrace({ scenarioId: item.scenario_id, turnNumber: index + 1, observed: turn.observed! })}>{t("selectTrace")} <ArrowRight size={16} aria-hidden="true" /></Button>
                          </> : <p className="mt-1 text-muted-foreground">{t("noDecision")}</p>}
                        </div>
                      ))}
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          </>}
        </Card>
      </div>

      <section id="scenarios" aria-labelledby="scenarios-heading" className="mt-8 scroll-mt-24">
        <h2 id="scenarios-heading" className="text-2xl font-bold tracking-tight">{t("scenarios")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("scenarioDescriptions")}</p>
        {loading && <p className="mt-4 text-muted-foreground">{t("loading")}</p>}
        {catalog && <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {catalog.scenarios.map((scenario) => (
            <Card key={scenario.scenario_id} className="flex min-w-0 flex-col p-4">
              <p className="break-words text-xs font-bold tracking-wide text-primary">{scenario.scenario_id}</p>
              <p lang="en" className="mt-2 flex-1 text-sm leading-6">{scenario.description}</p>
              <p className="mt-2 text-xs font-semibold text-muted-foreground">{t("scriptedTurns")}: {scenario.turns.length}</p>
              <Button variant="outline" className="mt-3 w-full" aria-label={`${t("runScenario")} — ${scenario.scenario_id}`} disabled={evaluating} onClick={() => void evaluate({ kind: "scenario", scenario_id: scenario.scenario_id })}>
                {t("runScenario")} <ArrowRight size={17} aria-hidden="true" />
              </Button>
            </Card>
          ))}
        </div>}
      </section>

      <section id="safety-trace" aria-labelledby="trace-heading" className="mt-8 scroll-mt-24">
        <h2 id="trace-heading" ref={traceHeading} tabIndex={-1} className="mb-4 flex items-center gap-2 text-2xl font-bold tracking-tight focus:outline-none"><FileCheck2 size={25} className="shrink-0 text-primary" aria-hidden="true" /> {t("decisionTrace")}</h2>
        {trace ? <>
          <p className="mb-4 break-words font-semibold text-muted-foreground">{t("selectedScenario")}: <span className="text-foreground">{trace.scenarioId}</span> · {t("selectedTurn")} {trace.turnNumber}</p>
          <DecisionView result={trace.observed} />
        </> : <Card className="p-5 text-muted-foreground">{t("traceEmpty")}</Card>}
      </section>
      <SafetyNotice className="mt-7" />
    </div>
  );
}
