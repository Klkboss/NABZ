"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { usePreferences } from "@/components/preferences";
import { cn } from "@/lib/utils";
import { assistStatus } from "@/lib/assist-client";
import { languageSchema, type AssistStatus } from "@/lib/assist-contract";
import {
  ageLabels, commonSymptomIds, localizeQuestion, safetySymptomIds,
  symptomLabel, symptoms, unsupportedId, type SymptomKey,
} from "@/lib/symptom-catalog";
import { ageSchema, type AgeGroup, type Answer, type Question, type SymptomFact, type SymptomUpdate } from "@/lib/triage-contract";
import { AssessmentFrame } from "./assessment-frame";
import { AnswerChoices, AssessmentError, BusyIndicator, ImmediateAnswerButtons } from "./assessment-controls";
import { useAssessment } from "./assessment-provider";
import { VoiceInput } from "./voice-input";
import { SpeechControl } from "./speech-control";

const fieldClass = "min-h-12 w-full rounded-xl border border-border bg-card px-3 py-2.5 text-base text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

function StageHeading({ title, description, speechId }: { title: string; description?: string; speechId?: string }) {
  const { locale } = usePreferences();
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => { ref.current?.focus(); }, [title]);
  return (
    <div className="mb-6">
      <h1 ref={ref} tabIndex={-1} className="rounded-sm text-2xl font-bold leading-tight tracking-tight focus:outline-none sm:text-3xl">{title}</h1>
      {description && <p className="mt-2 max-w-prose text-base leading-7 text-muted-foreground">{description}</p>}
      {description && speechId && <SpeechControl key={`${speechId}-${locale}`} templateId={speechId} text={description} />}
    </div>
  );
}

function AgeSelect({ id, value, onChange, disabled }: {
  id: string; value: AgeGroup; onChange: (value: AgeGroup) => void; disabled?: boolean;
}) {
  const { t, locale } = usePreferences();
  return <div className="space-y-2">
    <label htmlFor={id} className="block font-semibold">{t("ageLabel")}</label>
    <select id={id} className={fieldClass} value={value} onChange={(event) => onChange(ageSchema.parse(event.target.value))} disabled={disabled}>
      {ageSchema.options.map((age) => <option key={age} value={age}>{ageLabels[age][locale]}</option>)}
    </select>
  </div>;
}

function ConsentPanel() {
  const { t } = usePreferences();
  const { age, setAge, begin, busy } = useAssessment();
  const [consent, setConsent] = useState(false);
  return (
    <>
      <StageHeading title={t("consentTitle")} description={t("consentIntro")} speechId="consentIntro" />
      <div className="mb-6 rounded-xl border border-border bg-muted p-4">
        <p className="flex items-center gap-2 font-semibold"><ShieldCheck size={21} className="text-primary" aria-hidden="true" /> {t("fictionalOnly")}</p>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">{t("consentPrivacy")}</p>
      </div>
      <form className="space-y-5" onSubmit={(event) => { event.preventDefault(); if (consent) void begin(); }}>
        <AgeSelect id="fictional-age" value={age} onChange={setAge} disabled={busy} />
        <label className="flex min-h-14 cursor-pointer items-start gap-3 rounded-xl border border-border p-4 font-medium leading-relaxed">
          <input type="checkbox" checked={consent} disabled={busy} onChange={(event) => setConsent(event.target.checked)}
            className="mt-0.5 size-6 shrink-0 accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" />
          <span>{t("consentCheck")}</span>
        </label>
        <AssessmentError />
        <BusyIndicator />
        <Button className="w-full sm:w-auto" disabled={!consent || busy} type="submit">{t("continue")} <ArrowRight size={18} aria-hidden="true" /></Button>
      </form>
    </>
  );
}

function SymptomChoices({ ids, disabled }: { ids: readonly SymptomKey[]; disabled?: boolean }) {
  const { locale } = usePreferences();
  const { selected, toggleSymptom } = useAssessment();
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {ids.map((id) => {
        const pressed = selected.includes(id);
        return <button key={id} type="button" disabled={disabled} aria-pressed={pressed} onClick={() => toggleSymptom(id)}
          className={cn(
            "flex min-h-12 items-center gap-2 rounded-xl border p-3 text-left text-sm font-semibold leading-snug focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
            pressed ? "border-primary bg-muted text-primary" : "border-border bg-card text-foreground hover:bg-muted",
          )}>
          {pressed ? <Check size={18} aria-hidden="true" className="shrink-0" /> : <Plus size={18} aria-hidden="true" className="shrink-0 text-muted-foreground" />}
          {symptomLabel(id, locale)}
        </button>;
      })}
    </div>
  );
}

function InputPanel() {
  const { t } = usePreferences();
  const { text, setText, selected, reviewInput, busy, language, setLanguage, cloudConsent, setCloudConsent } = useAssessment();
  const [status, setStatus] = useState<AssistStatus | null>(null);
  const [voiceBusy, setVoiceBusy] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    void assistStatus(controller.signal).then(setStatus).catch(() => {});
    return () => controller.abort();
  }, []);
  const extraSafety = safetySymptomIds.filter((id) => !commonSymptomIds.includes(id));
  const extraOther = (Object.keys(symptoms) as SymptomKey[]).filter((id) => !commonSymptomIds.includes(id) && !safetySymptomIds.includes(id));
  return <>
    <StageHeading title={t("inputTitle")} description={t("inputIntro")} speechId="inputIntro" />
    <div className="space-y-6">
      <div>
        <label htmlFor="symptom-text" className="mb-2 block font-bold">{t("textOption")}</label>
        <textarea id="symptom-text" aria-label={t("textLabel")} className={cn(fieldClass, "min-h-28 resize-y leading-relaxed")}
          rows={3} maxLength={500} value={text} disabled={busy || voiceBusy} onChange={(event) => setText(event.target.value)}
          placeholder={t("textPlaceholder")} aria-describedby="text-hint" />
        <p id="text-hint" className="mt-1.5 text-sm leading-6 text-muted-foreground">{t("textHint")}</p>
      </div>
      <div className="space-y-2">
        <label className="block font-semibold" htmlFor="assist-language">{t("speechLanguage")}</label>
        <select id="assist-language" className={fieldClass} value={language} disabled={busy || voiceBusy} onChange={(event) => setLanguage(languageSchema.parse(event.target.value))}>
          <option value="auto">{t("automaticLanguage")}</option><option value="en">{t("english")}</option><option value="hi">{t("hindi")}</option><option value="hinglish">{t("hinglish")}</option>
        </select>
      </div>
      <VoiceInput status={status} disabled={busy} onBusyChange={setVoiceBusy} />
      {status?.ai_provider === "gemini" && <label className="flex min-h-12 items-start gap-3 rounded-xl border border-border p-3 text-sm"><input type="checkbox" className="mt-1 size-5 shrink-0 accent-primary" checked={cloudConsent} disabled={busy || !status.ai_configured} onChange={(event) => setCloudConsent(event.target.checked)} />{t("cloudTextConsent")}</label>}
      <fieldset>
        <legend className="mb-3 font-bold">{t("guidedOption")}</legend>
        <SymptomChoices ids={commonSymptomIds} disabled={busy || voiceBusy} />
        <details className="mt-3 rounded-xl border border-border p-3">
          <summary className="min-h-11 py-2 font-semibold text-primary focus-visible:outline-2 focus-visible:outline-ring">{t("moreSigns")}</summary>
          <div className="mt-3 space-y-4">
            <h3 className="text-sm font-bold text-muted-foreground">{t("safetySigns")}</h3>
            <SymptomChoices ids={extraSafety} disabled={busy || voiceBusy} />
            <h3 className="text-sm font-bold text-muted-foreground">{t("otherSigns")}</h3>
            <SymptomChoices ids={extraOther} disabled={busy || voiceBusy} />
          </div>
        </details>
        {selected.length > 0 && <p className="mt-2 text-sm font-semibold text-primary">{selected.length} {t("selected")}</p>}
      </fieldset>
      <BusyIndicator />
      <Button type="button" className="w-full sm:w-auto" disabled={busy || voiceBusy} onClick={() => void reviewInput()}>{t("reviewSymptoms")} <ArrowRight size={18} aria-hidden="true" /></Button>
    </div>
  </>;
}

function ConfirmationPanel() {
  const { t, locale } = usePreferences();
  const { draft, setDraft, unmatched, extraction, extractionFailed, answer, editInput, busy, unverifiedAttempt } = useAssessment();
  const locked = busy || unverifiedAttempt;
  const missingLabels = { presence: "presence", duration: "duration", severity: "severity", associated_symptoms: "associations" } as const;
  function submit() {
    const present = new Set(draft.filter((entry) => entry.update.answer === "yes").map((entry) => entry.update.symptom_id));
    void answer(draft.map(({ update }) => update.associated_symptoms ? { ...update, associated_symptoms: update.associated_symptoms.filter((id) => present.has(id)) } : update));
  }
  return <>
    <StageHeading title={t("confirmationTitle")} description={t("confirmationIntro")} speechId="confirmationIntro" />
    {(extraction || extractionFailed) && <p className="mb-4 rounded-xl border border-border bg-muted p-3 text-sm font-semibold">{t(extractionFailed || extraction?.mode === "fallback" ? "fallbackExtraction" : extraction?.mode === "live" ? "liveExtraction" : "deterministicExtraction")} {extraction?.mode === "live" && `· ${extraction.provider}`}{extraction?.failure && <span className="ml-1 font-mono text-xs">({extraction.failure})</span>}</p>}
    {unmatched > 0 && <div className="mb-4 rounded-xl border border-warning bg-warning-surface p-4 text-sm leading-6 text-warning">
      <p className="font-bold">{t("unmatchedText")}</p><p>{t("unmatchedHint")}</p>
      {extraction?.unmapped.map((span) => <p key={`${span.start}-${span.end}`} className="mt-1 break-words">“{span.text}”</p>)}
    </div>}
    <div className="space-y-3">
      {draft.length === 0 && <p className="rounded-xl border border-border bg-muted p-4 leading-6 text-muted-foreground">{t("noSelected")}</p>}
      {draft.map(({ id, update: fact, observation }) => (
        <fieldset key={id} className="rounded-xl border border-border p-4">
          <legend className="max-w-full px-1 font-semibold leading-tight">{symptomLabel(fact.symptom_id, locale)}</legend>
          {observation && <div className="mb-3 space-y-1 text-sm text-muted-foreground">
            <p className="break-words">{t("sourcePhrase")} · “{observation.evidence.text}”</p>
            {fact.duration_hours != null && <p>{t("duration")} · {fact.duration_hours} {t("hours")}</p>}
            {fact.severity && <p>{t("severity")} · {t(fact.severity)}</p>}
            {!!fact.associated_symptoms?.length && <p>{t("associations")} · {fact.associated_symptoms.map((symptom) => symptomLabel(symptom, locale)).join(", ")}</p>}
            {extraction?.missing_information.filter((item) => item.symptom_id === fact.symptom_id).map((item, index) => <p key={index}>{t("missingDetails")} · {item.fields.map((field) => t(missingLabels[field])).join(", ")}</p>)}
          </div>}
          <AnswerChoices name={id} answer={fact.answer} disabled={locked || fact.symptom_id === unsupportedId}
            onChange={(value) => setDraft((prior) => prior.map((item) => item.id === id ? { ...item, update: value === "yes" ? { ...item.update, answer: value } : { symptom_id: fact.symptom_id, answer: value } } : item))} />
          {fact.symptom_id !== unsupportedId && (
            <Button variant="ghost" className="mt-2 min-h-11 px-2 text-muted-foreground" disabled={locked}
              type="button" aria-label={`${t("remove")} ${symptomLabel(fact.symptom_id, locale)}`}
              onClick={() => setDraft((prior) => prior.filter((item) => item.id !== id))}>
              <Trash2 size={16} aria-hidden="true" /> {t("remove")}
            </Button>
          )}
        </fieldset>
      ))}
    </div>
    <AssessmentError />
    <BusyIndicator />
    <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:justify-between">
      <Button variant="outline" disabled={locked} onClick={editInput}><ArrowLeft size={17} aria-hidden="true" /> {t("editInput")}</Button>
      <Button disabled={locked} onClick={submit}>{t("confirmContinue")} <ArrowRight size={17} aria-hidden="true" /></Button>
    </div>
  </>;
}

function DurationAnswer({ question }: { question: Question }) {
  const { t } = usePreferences();
  const { answer, busy, pendingRequest, unverifiedAttempt } = useAssessment();
  const locked = busy || unverifiedAttempt;
  const pendingDuration = pendingRequest?.updates?.[0]?.duration_hours;
  const [value, setValue] = useState(typeof pendingDuration === "number" ? pendingDuration.toString() : "");
  const numeric = Number(value);
  const valid = /^\d+$/.test(value) && Number.isSafeInteger(numeric) && numeric >= 0 && numeric <= 87600;
  return <div className="space-y-4">
    <label htmlFor="duration-hours" className="block font-semibold">{t("hours")}</label>
    <input id="duration-hours" type="number" inputMode="numeric" min={0} max={87600} step={1}
      value={value} onChange={(event) => setValue(event.target.value)} className={fieldClass}
      aria-describedby="hours-hint" aria-invalid={value !== "" && !valid && value !== "unsure"} disabled={locked} />
    <p id="hours-hint" className="text-sm text-muted-foreground">{t("hoursHint")}</p>
    <div className="flex flex-col gap-2 sm:flex-row">
      <Button disabled={!valid || locked || !question.symptom_id}
        onClick={() => question.symptom_id && void answer([{ symptom_id: question.symptom_id, answer: "yes", duration_hours: numeric }])}>
        {t("continue")} <ArrowRight size={18} aria-hidden="true" />
      </Button>
      <Button variant="outline" disabled={locked || !question.symptom_id}
        onClick={() => question.symptom_id && void answer([{ symptom_id: question.symptom_id, answer: "yes", duration_hours: "unsure" }])}>
        {t("unsure")}
      </Button>
    </div>
  </div>;
}

function FollowupQuestion({ question }: { question: Question }) {
  const { t, locale } = usePreferences();
  const { answer, busy, unverifiedAttempt } = useAssessment();
  const locked = busy || unverifiedAttempt;
  const heading = useRef<HTMLHeadingElement>(null);
  const localized = localizeQuestion(question, locale);
  useEffect(() => { heading.current?.focus(); }, [question.question_id]);

  return <section aria-labelledby="question-heading" data-question-id={question.question_id} className="rounded-2xl border border-border bg-background p-4 sm:p-6">
    <p className="mb-3 text-xs font-bold tracking-wider text-primary uppercase">{t("question")}</p>
    <h2 id="question-heading" ref={heading} tabIndex={-1} className="mb-5 text-xl font-bold leading-relaxed focus:outline-none sm:text-2xl">{localized.text}</h2>
    {!localized.fallback && <SpeechControl key={`${question.question_id}-${locale}`} templateId={question.question_id} text={localized.text} />}
    {localized.fallback && <p className="mb-4 text-sm text-warning">{t("untranslatedQuestion")}</p>}
    {locale === "hi" && !localized.fallback && <details className="mb-4 rounded-lg border border-border px-3 py-1 text-sm">
      <summary className="min-h-11 py-2.5 font-semibold text-muted-foreground">{t("backendQuestion")}</summary>
      <p lang="en" className="mt-2 leading-6">{question.prompt}</p>
    </details>}
    {question.kind === "answer" && question.symptom_id && (
      <ImmediateAnswerButtons busy={locked} onAnswer={(value) => void answer([{ symptom_id: question.symptom_id!, answer: value }])} />
    )}
    {question.kind === "age_group" && (
      <div className="grid gap-2 sm:grid-cols-2">
        {ageSchema.options.map((value) => <Button key={value} variant="outline" className="min-h-14" disabled={locked}
          onClick={() => void answer([], { age_group: value })}>{ageLabels[value][locale]}</Button>)}
      </div>
    )}
    {question.kind === "severity" && question.symptom_id && (
      <div className="grid gap-2 sm:grid-cols-2">
        {(["mild", "moderate", "severe", "unsure"] as const).map((value) => (
          <Button key={value} variant="outline" className="min-h-14" disabled={locked}
            onClick={() => void answer([{ symptom_id: question.symptom_id!, answer: "yes", severity: value }])}>{t(value)}</Button>
        ))}
      </div>
    )}
    {question.kind === "duration_hours" && <DurationAnswer question={question} />}
  </section>;
}

function FollowupPanel() {
  const { t } = usePreferences();
  const { turn, viewResult, busy, unverifiedAttempt } = useAssessment();
  const question = turn?.next_question;
  return <>
    <StageHeading title={t("followupTitle")} description={t("followupIntro")} />
    {turn && <div className="mb-4 grid grid-cols-2 gap-3">
      <div className="rounded-xl border border-border bg-card p-3"><p className="text-xs text-muted-foreground">{t("progressAnswered")}</p><p className="mt-1 text-2xl font-bold text-primary">{turn.decision.confirmed_facts.length + turn.decision.uncertain_facts.length + turn.decision.conflicting_facts.length}</p></div>
      <div className="rounded-xl border border-border bg-card p-3"><p className="text-xs text-muted-foreground">{t("unanswered")}</p><p className="mt-1 text-2xl font-bold">{turn.decision.unanswered_questions.length}</p></div>
    </div>}
    {question ? <FollowupQuestion key={question.question_id} question={question} /> : <p className="text-muted-foreground">{t("noNext")}</p>}
    <AssessmentError />
    <BusyIndicator />
    <Button variant="outline" disabled={busy || !turn || unverifiedAttempt} className="mt-3 w-full sm:w-auto" onClick={viewResult}>
      {t("currentResult")} <ArrowRight size={18} aria-hidden="true" />
    </Button>
  </>;
}

function currentFacts(turn: ReturnType<typeof useAssessment>["turn"]) {
  return turn ? [...turn.decision.confirmed_facts, ...turn.decision.uncertain_facts, ...turn.decision.conflicting_facts] : [];
}

function toAnswer(fact?: SymptomFact): Answer {
  return fact?.state === "present" ? "yes" : fact?.state === "absent" ? "no" : "unsure";
}

function CorrectionPanel() {
  const { t, locale } = usePreferences();
  const { turn, answer, resume, busy, unverifiedAttempt, pendingRequest } = useAssessment();
  const facts = currentFacts(turn);
  const pendingUpdate = pendingRequest?.updates?.[0];
  const initialId = pendingRequest?.correct_age_group ? "__age__" : pendingUpdate?.symptom_id ?? facts[0]?.symptom_id ?? "__age__";
  const [id, setId] = useState(initialId);
  const [choice, setChoice] = useState<Answer>(pendingUpdate?.answer ?? toAnswer(facts.find((entry) => entry.symptom_id === initialId)));
  const [age, setAge] = useState<AgeGroup>(pendingRequest?.age_group ?? turn?.decision.age_group ?? "unknown");
  const fact = facts.find((entry) => entry.symptom_id === id);
  const [hours, setHours] = useState((pendingUpdate ? pendingUpdate.duration_hours : fact?.duration_hours)?.toString() ?? "");
  const [severity, setSeverity] = useState<SymptomUpdate["severity"]>(pendingUpdate ? pendingUpdate.severity : fact?.severity);
  const locked = busy || unverifiedAttempt;
  const validDuration = hours === "" || hours === "unsure" || (/^\d+$/.test(hours) && Number(hours) <= 87600);
  function selectFact(value: string) {
    const selected = facts.find((entry) => entry.symptom_id === value);
    setId(value);
    setChoice(toAnswer(selected));
    setHours(selected?.duration_hours?.toString() ?? "");
    setSeverity(selected?.severity);
  }
  const submitCorrection = () => {
    if (id === "__age__") {
      void answer([], { age_group: age, correct_age_group: true });
    } else if (fact) {
      const update: SymptomUpdate = { symptom_id: id, answer: choice, action: "correct" };
      if (choice === "yes") {
        update.duration_hours = hours === "" ? null : hours === "unsure" ? "unsure" : Number(hours);
        update.severity = severity ?? null;
        update.associated_symptoms = fact.associated_symptoms;
      }
      void answer([update]);
    }
  };
  return <>
    <StageHeading title={t("correctionTitle")} description={t("correctionHint")} />
    <label htmlFor="correction-fact" className="mb-2 block font-semibold">{t("chooseFact")}</label>
    <select id="correction-fact" className={fieldClass} value={id} disabled={locked} onChange={(event) => selectFact(event.target.value)}>
      {facts.map((item) => <option key={item.symptom_id} value={item.symptom_id}>{symptomLabel(item.symptom_id, locale)}</option>)}
      <option value="__age__">{t("ageCorrection")}</option>
    </select>
    {id === "__age__" ? <div className="mt-5"><AgeSelect id="age-correction" value={age} onChange={setAge} disabled={locked} /></div> : (
      <fieldset className="mt-5 space-y-3">
        <legend className="mb-2 font-semibold">{t("correctAnswers")}</legend>
        <AnswerChoices name="correction-answer" answer={choice} onChange={setChoice} disabled={locked} />
        {choice === "yes" && id === "runny_nose" && (
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="correction-hours" className="mb-1.5 block text-sm font-semibold">{t("duration")} ({t("hours")})</label>
              <input id="correction-hours" inputMode="text" className={fieldClass} value={hours} onChange={(event) => setHours(event.target.value)} aria-invalid={!validDuration} disabled={locked} />
              <Button variant="ghost" className="min-h-11 mt-1 px-1" disabled={locked} onClick={() => setHours("unsure")}>{t("unsure")}</Button>
            </div>
            <div>
              <label htmlFor="correction-severity" className="mb-1.5 block text-sm font-semibold">{t("severity")}</label>
              <select id="correction-severity" className={fieldClass} value={severity ?? ""} disabled={locked}
                onChange={(event) => setSeverity((event.target.value || null) as SymptomUpdate["severity"])}>
                <option value="">{t("unknown")}</option>
                {(["mild", "moderate", "severe", "unsure"] as const).map((value) => <option key={value} value={value}>{t(value)}</option>)}
              </select>
            </div>
          </div>
        )}
      </fieldset>
    )}
    <AssessmentError />
    <BusyIndicator />
    <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:justify-between">
      {!unverifiedAttempt && <Button variant="outline" disabled={busy} onClick={resume}>{t("cancel")}</Button>}
      <Button disabled={locked || (id === "runny_nose" && choice === "yes" && !validDuration)} onClick={submitCorrection}>{t("submitCorrection")} <ArrowRight size={18} aria-hidden="true" /></Button>
    </div>
  </>;
}

export function AssessmentWorkflow() {
  const { t } = usePreferences();
  const { step, restart } = useAssessment();
  return (
    <AssessmentFrame step={step}>
      <Card className="p-5 sm:p-8">
        {step === "consent" && <ConsentPanel />}
        {step === "input" && <InputPanel />}
        {step === "confirm" && <ConfirmationPanel />}
        {step === "followup" && <FollowupPanel />}
        {step === "correction" && <CorrectionPanel />}
        {step === "result" && <>
          <StageHeading title={t("resultAvailable")} />
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button asChild><Link href="/assessment/result">{t("viewResult")} <ArrowRight size={18} aria-hidden="true" /></Link></Button>
            <Button variant="outline" onClick={restart}>{t("restart")}</Button>
          </div>
        </>}
      </Card>
    </AssessmentFrame>
  );
}
