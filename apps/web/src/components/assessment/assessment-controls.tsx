"use client";

import { AlertTriangle, Check, CircleHelp, LoaderCircle, X } from "lucide-react";
import { usePreferences } from "@/components/preferences";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useAssessment } from "./assessment-provider";
import type { Answer } from "@/lib/triage-contract";

export const answers: Answer[] = ["yes", "no", "unsure"];
const answerIcons = { yes: Check, no: X, unsure: CircleHelp };

export function AnswerChoices({ name, answer, onChange, disabled = false }: {
  name: string; answer: Answer; onChange: (answer: Answer) => void; disabled?: boolean;
}) {
  const { t } = usePreferences();
  return (
    <div className="grid grid-cols-3 gap-2">
      {answers.map((value) => {
        const Icon = answerIcons[value];
        return <label key={value} className="relative cursor-pointer">
          <input name={name} type="radio" className="peer sr-only" value={value} checked={answer === value}
            disabled={disabled} onChange={() => onChange(value)} />
          <span className="flex min-h-12 items-center justify-center gap-1 rounded-xl border border-border px-2 py-2 text-center text-sm font-semibold peer-checked:border-primary peer-checked:bg-muted peer-checked:text-primary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-ring peer-disabled:opacity-50">
            <Icon size={17} aria-hidden="true" className="shrink-0" /> {t(value)}
          </span>
        </label>;
      })}
    </div>
  );
}

export function ImmediateAnswerButtons({ onAnswer, busy }: { onAnswer: (value: Answer) => void; busy: boolean }) {
  const { t } = usePreferences();
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {answers.map((value) => {
        const Icon = answerIcons[value];
        return <Button key={value} variant="outline" onClick={() => onAnswer(value)} disabled={busy}
          className={cn("min-h-16 justify-start gap-3 p-4 text-base sm:justify-center",
            value === "yes" && "border-primary text-primary")}>
          <Icon size={23} aria-hidden="true" />{t(value)}
        </Button>;
      })}
    </div>
  );
}

export function AssessmentError() {
  const { t } = usePreferences();
  const { error, restart, busy, retryPending, unverifiedAttempt } = useAssessment();
  if (!error) return null;
  return (
    <div role="alert" className="my-4 rounded-xl border border-danger bg-danger-surface p-4 text-sm leading-6 text-danger">
      <div className="flex items-start gap-2"><AlertTriangle aria-hidden="true" size={20} className="mt-0.5 shrink-0" /><p>{t(error)}</p></div>
      {unverifiedAttempt && <div className="mt-3 flex flex-wrap gap-2">
        {error !== "missingSession" && error !== "staleSession" && (
          <Button disabled={busy} onClick={() => void retryPending()}>{t("retry")}</Button>
        )}
        <Button variant="outline" disabled={busy} onClick={restart}>{t("restart")}</Button>
      </div>}
    </div>
  );
}

export function BusyIndicator() {
  const { busy } = useAssessment();
  const { t } = usePreferences();
  return <div role="status" aria-live="polite" className="min-h-6 text-sm text-muted-foreground">
    {busy && <span className="inline-flex items-center gap-2"><LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> {t("saving")}</span>}
  </div>;
}
