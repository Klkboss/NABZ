"use client";

import { AlertCircle, AlertTriangle, CheckCircle2, Clock3, ExternalLink, FileCheck2, ShieldAlert, ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { usePreferences } from "@/components/preferences";
import { SpeechControl } from "./speech-control";
import { ERSS_SOURCE } from "@/components/safety-notice";
import { ageLabels, localizeQuestion, reasonLabels, symptomLabel, urgencyLabels } from "@/lib/symptom-catalog";
import { cn } from "@/lib/utils";
import type { DecisionTrace, RuleMatch, SymptomFact, TurnResponse, Urgency } from "@/lib/triage-contract";
import type { CopyKey } from "@/lib/i18n";

const presentation = {
  EMERGENCY: { icon: ShieldAlert, tone: "border-danger bg-danger-surface text-danger", next: "guidanceEmergency" },
  URGENT: { icon: AlertTriangle, tone: "border-warning bg-warning-surface text-warning", next: "guidanceUrgent" },
  SOON: { icon: Clock3, tone: "border-blue bg-blue-surface text-blue", next: "guidanceSoon" },
  SELF_CARE: { icon: CheckCircle2, tone: "border-success bg-success-surface text-success", next: "guidanceSelfCare" },
  review: { icon: AlertCircle, tone: "border-warning bg-warning-surface text-warning", next: "guidanceReview" },
} as const satisfies Record<Urgency | "review", { icon: typeof AlertCircle; tone: string; next: CopyKey }>;

export function UrgencyBadge({ urgency }: { urgency: Urgency | null }) {
  const { locale, t } = usePreferences();
  const style = presentation[urgency ?? "review"];
  const Icon = style.icon;
  return (
    <span className={cn("inline-flex max-w-full items-center gap-1.5 rounded-lg border px-2.5 py-1 text-sm font-bold", style.tone)}>
      <Icon size={17} className="shrink-0" aria-hidden="true" />{urgency ? urgencyLabels[urgency][locale] : t("humanReview")}
    </span>
  );
}

function FactList({ facts, title }: { facts: SymptomFact[]; title?: string }) {
  const { t, locale } = usePreferences();
  return (
    <section className="min-w-0">
      {title && <h3 className="mb-2 font-bold">{title}</h3>}
      {facts.length === 0 ? <p className="text-sm text-muted-foreground">{t("noFacts")}</p> : (
        <ul className="divide-y divide-border rounded-xl border border-border bg-card">
          {facts.map((fact) => (
            <li key={fact.symptom_id} className="p-3 sm:p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="min-w-0 break-words font-semibold">{symptomLabel(fact.symptom_id, locale)}</p>
                <span className="rounded-lg bg-muted px-2 py-1 text-xs font-semibold text-foreground">
                  {t(fact.state)}
                </span>
              </div>
              {(fact.duration_hours !== null || fact.severity !== null) && (
                <p className="mt-1 text-sm leading-6 text-muted-foreground">
                  {fact.duration_hours !== null && `${t("duration")}: ${fact.duration_hours === "unsure" ? t("unsure") : `${fact.duration_hours} ${t("hours")}`}`}
                  {fact.duration_hours !== null && fact.severity !== null && " · "}
                  {fact.severity !== null && `${t("severity")}: ${t(fact.severity)}`}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function RuleList({ title, rules }: { title: string; rules: RuleMatch[] }) {
  const { t, locale } = usePreferences();
  return (
    <section>
      <h3 className="mb-3 font-bold">{title}</h3>
      {rules.length === 0 ? <p className="text-sm text-muted-foreground">{t("noRules")}</p> : (
        <div className="space-y-3">
          {rules.map((rule) => (
            <details key={rule.rule_id} className="rounded-xl border border-border bg-card p-3 sm:p-4">
              <summary className="min-h-11 rounded-md py-2 focus-visible:outline-2 focus-visible:outline-ring">
                <span className="inline-flex flex-wrap items-center gap-2 font-bold"><code className="text-sm text-primary">{rule.rule_id}</code><UrgencyBadge urgency={rule.urgency} /></span>
              </summary>
              <p lang="en" className="mt-3 text-sm leading-6 text-muted-foreground">{rule.description}</p>
              <p className="mt-2 text-xs font-semibold text-muted-foreground">{t("unreviewedRule")}</p>
              <ul className="mt-3 list-disc space-y-1 pl-5 text-sm leading-6">
                {rule.matched_conditions.map((condition, index) => (
                  <li key={`${condition.symptom_id}-${index}`}>{symptomLabel(condition.symptom_id, locale)}:{" "}
                    {condition.kind === "state" && t(condition.equals)}
                    {condition.kind === "severity" && t(condition.equals)}
                    {condition.kind === "duration_hours" && `${t(condition.operator === "gte" ? "atLeast" : "atMost")} ${condition.hours} ${t("hours")}`}
                  </li>
                ))}
              </ul>
              <p lang="en" className="mt-3 text-sm leading-6 text-muted-foreground">{rule.known_limitations}</p>
            </details>
          ))}
        </div>
      )}
    </section>
  );
}

function ProviderLine({ label, signal }: { label: string; signal: DecisionTrace["ml_signal"] }) {
  const { t, locale } = usePreferences();
  return (
    <div className="min-w-0 rounded-xl border border-border bg-background p-3">
      <dt className="text-xs font-semibold text-muted-foreground">{label}</dt>
      <dd className="mt-1 font-semibold">{t(signal.availability === "not_configured" ? "notConfigured" : signal.availability)}</dd>
      {signal.proposed_urgency && <p className="mt-1 break-words text-sm">{urgencyLabels[signal.proposed_urgency][locale]} · {t(signal.eligible ? "eligible" : "notEligible")}</p>}
    </div>
  );
}

export function DecisionView({ result, actions }: { result: TurnResponse; actions?: ReactNode }) {
  const { t, locale } = usePreferences();
  const decision = result.decision;
  const style = presentation[decision.final_urgency ?? "review"];
  const UrgencyIcon = style.icon;
  const allReasons = (reasons: string[]) => reasons.map((reason) => reasonLabels[reason]?.[locale] ?? reason);
  const urgencyText = (urgency: Urgency | null) => urgency ? urgencyLabels[urgency][locale] : t("noSignal");
  return (
    <div className="min-w-0 space-y-5">
      <section aria-label={t("resultTitle")} className={cn("rounded-2xl border p-5 sm:p-7", style.tone)}>
        <div className="flex flex-wrap items-start gap-4">
          <span className="grid size-14 shrink-0 place-items-center rounded-2xl border border-current/30"><UrgencyIcon size={30} aria-hidden="true" /></span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">{t("fictionalOnly")}</p>
            <h2 data-testid="urgency-result" className="mt-1 break-words text-3xl font-bold leading-tight sm:text-4xl">{decision.final_urgency ? urgencyLabels[decision.final_urgency][locale] : t("humanReview")}</h2>
            {decision.final_urgency && <p className="mt-1 text-xs font-bold tracking-wider uppercase">{decision.final_urgency}</p>}
            {decision.final_urgency && decision.human_review_required && (
              <p className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-current/40 px-2.5 py-1.5 text-sm font-semibold">
                <AlertCircle size={17} aria-hidden="true" className="shrink-0" /> {t("humanReview")}
              </p>
            )}
          </div>
        </div>
        {result.conversation_state === "AWAITING_ANSWER" && <p className="mt-4 font-semibold">{t("provisionalResult")}</p>}
      </section>

      <Card className="p-5 sm:p-6">
        <h2 className="flex items-center gap-2 text-xl font-bold"><ShieldCheck size={22} className="shrink-0 text-primary" aria-hidden="true" /> {t("nextSteps")}</h2>
        <p className="mt-3 leading-7">{t(style.next)}</p>
        <SpeechControl key={`${style.next}-${locale}`} templateId={style.next} text={t(style.next)} />
        {decision.final_urgency === "EMERGENCY" && (
          <a className="mt-2 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary underline underline-offset-3" href={ERSS_SOURCE} target="_blank" rel="noreferrer">
            {t("emergencySource")} <ExternalLink size={14} className="shrink-0" aria-hidden="true" />
          </a>
        )}
        <p className="mt-3 text-sm leading-6 text-muted-foreground">{t("demoGuidance")} {t("limitation")}</p>
      </Card>

      {decision.human_review_required && (
        <section aria-label={t("humanReview")} className="flex items-start gap-3 rounded-2xl border border-warning bg-warning-surface p-4 text-warning">
          <AlertCircle size={24} className="mt-0.5 shrink-0" aria-hidden="true" />
          <div className="min-w-0"><h3 className="text-lg font-bold">{t("reviewReasons")}</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-6">{allReasons(decision.review_reasons).map((reason, index) => <li key={index}>{reason}</li>)}</ul>
            <p className="mt-2 text-sm leading-6">{t("reviewNotConnected")}</p>
          </div>
        </section>
      )}

      {actions}

      <Card className="p-5 sm:p-6">
        <div className="space-y-5">
          <p className="text-sm text-muted-foreground">{t("ageLabel")}: <strong className="text-foreground">{ageLabels[decision.age_group][locale]}</strong></p>
          <section>
            <h2 className="mb-3 text-lg font-bold">{t("confirmed")}</h2>
            <FactList title={t("present")} facts={decision.confirmed_facts.filter((fact) => fact.state === "present")} />
            {decision.confirmed_facts.some((fact) => fact.state === "absent") && (
              <details className="mt-3 rounded-xl border border-border bg-background p-3">
                <summary className="min-h-11 py-2 font-semibold focus-visible:outline-2 focus-visible:outline-ring">
                  {t("absent")} ({decision.confirmed_facts.filter((fact) => fact.state === "absent").length})
                </summary>
                <FactList facts={decision.confirmed_facts.filter((fact) => fact.state === "absent")} />
              </details>
            )}
          </section>
          {decision.uncertain_facts.length > 0 && <FactList title={t("uncertainFacts")} facts={decision.uncertain_facts} />}
          {(decision.conflicting_facts.length > 0 || decision.conflicting_age_group) && (
            <div className="space-y-2">
              <p className="text-sm leading-6 text-warning">{t("conflictNote")}</p>
              {decision.conflicting_age_group && <p className="text-sm font-semibold">{t("ageConflict")}</p>}
              <FactList title={t("conflictingFacts")} facts={decision.conflicting_facts} />
            </div>
          )}
        </div>
      </Card>

      <Card className="space-y-6 p-5 sm:p-6">
        <RuleList title={t("appliedRules")} rules={decision.matched_rules} />
        {decision.retained_rule_matches.length > 0 && <RuleList title={t("retainedRules")} rules={decision.retained_rule_matches} />}
        <section>
          <h3 className="mb-3 font-bold">{t("sources")}</h3>
          {decision.source_references.length === 0 ? <p className="text-sm text-muted-foreground">{t("noSources")}</p> : (
            <div className="space-y-3">
              {decision.source_references.map((source) => (
                <div key={`${source.source_url}-${source.source_version}`} className="rounded-xl border border-border bg-background p-3">
                  <a href={source.source_url} target="_blank" rel="noreferrer" lang="en"
                    className="inline-flex min-h-11 items-center gap-2 break-words text-sm font-bold text-primary underline underline-offset-3 focus-visible:outline-2 focus-visible:outline-ring">
                    {source.title} <ExternalLink size={15} className="shrink-0" aria-hidden="true" />
                  </a>
                  <p className="text-sm text-muted-foreground">{t("sourceReviewDate")}: {source.source_version}</p>
                  <p className="mt-1 text-xs font-semibold text-muted-foreground">{t("sourceEnglish")}</p>
                  <p lang="en" className="mt-1 text-sm leading-6">{source.intended_context}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </Card>

      <Card className="p-5 sm:p-6">
        <h2 className="flex items-center gap-2 text-xl font-bold"><FileCheck2 size={22} className="shrink-0 text-primary" aria-hidden="true" /> {t("decisionTrace")}</h2>
        <dl className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-border bg-background p-3">
            <dt className="text-xs font-semibold text-muted-foreground">{t("ruleVersion")}</dt>
            <dd data-testid="rule-version" className="mt-1 break-words font-semibold">{decision.rule_engine_version}</dd>
          </div>
          <div className="rounded-xl border border-border bg-background p-3">
            <dt className="text-xs font-semibold text-muted-foreground">{t("deterministicUrgency")}</dt>
            <dd className="mt-1 font-semibold">{urgencyText(decision.deterministic_urgency)}</dd>
          </div>
          {decision.retained_safety_urgency && <div className="rounded-xl border border-border bg-background p-3">
            <dt className="text-xs font-semibold text-muted-foreground">{t("retainedUrgency")}</dt>
            <dd className="mt-1 font-semibold">{urgencyText(decision.retained_safety_urgency)}</dd>
          </div>}
          <ProviderLine label={t("mlSignal")} signal={decision.ml_signal} />
          <ProviderLine label={t("llmSignal")} signal={decision.llm_signal} />
        </dl>
        <div className="mt-5 space-y-5">
          <section>
            <h3 className="mb-2 font-bold">{t("decisionReasons")}</h3>
            <ul className="list-disc space-y-1 pl-5 text-sm leading-6">{allReasons(decision.decision_reasons).map((reason, index) => <li key={index}>{reason}</li>)}</ul>
          </section>
          {decision.review_reasons.length > 0 && <section>
            <h3 className="mb-2 font-bold">{t("reviewReasons")}</h3>
            <ul className="list-disc space-y-1 pl-5 text-sm leading-6">{allReasons(decision.review_reasons).map((reason, index) => <li key={index}>{reason}</li>)}</ul>
          </section>}
          {decision.unsupported_symptom_ids.length > 0 && <section>
            <h3 className="mb-2 font-bold">{t("unsupportedFacts")}</h3>
            <ul className="list-disc space-y-1 pl-5 text-sm leading-6">{decision.unsupported_symptom_ids.map((id) => <li key={id}>{symptomLabel(id, locale)}</li>)}</ul>
          </section>}
          <details className="rounded-xl border border-border bg-background p-3">
            <summary className="min-h-11 py-2 font-semibold focus-visible:outline-2 focus-visible:outline-ring">{t("applicableRules")} ({decision.applicable_rule_ids.length})</summary>
            <div className="mt-2 flex flex-wrap gap-2">{decision.applicable_rule_ids.map((id) => <code key={id} className="rounded-md bg-muted px-2 py-1 text-xs">{id}</code>)}</div>
          </details>
          <details className="rounded-xl border border-border bg-background p-3">
            <summary className="min-h-11 py-2 font-semibold focus-visible:outline-2 focus-visible:outline-ring">{t("unanswered")} ({decision.unanswered_questions.length})</summary>
            <ul className="mt-2 list-disc space-y-2 pl-5 text-sm leading-6">
              {decision.unanswered_questions.map((question) => <li key={question.question_id}>{localizeQuestion(question, locale).text}</li>)}
            </ul>
          </details>
          <div className="rounded-xl border border-border bg-muted p-3">
            <p className="text-xs font-semibold text-muted-foreground">{t("auditHash")}</p>
            <code data-testid="audit-hash" className="mt-1 block break-all text-xs leading-6 text-foreground">{result.audit_hash}</code>
          </div>
        </div>
      </Card>
    </div>
  );
}
