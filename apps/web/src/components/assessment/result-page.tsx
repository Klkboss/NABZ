"use client";

import Link from "next/link";
import { AlertCircle, ArrowRight, MapPin, RotateCcw, SquarePen } from "lucide-react";
import { usePreferences } from "@/components/preferences";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { AssessmentFrame } from "./assessment-frame";
import { useAssessment } from "./assessment-provider";
import { DecisionView } from "./decision-view";
import { BusyIndicator } from "./assessment-controls";

export function ResultPage() {
  const { t } = usePreferences();
  const { step, turn, correct, resume, restart, busy, unverifiedAttempt } = useAssessment();
  return (
    <AssessmentFrame step={turn && !unverifiedAttempt ? (turn.conversation_state === "AWAITING_ANSWER" ? "followup" : "result") : step}
      followupPaused={Boolean(!unverifiedAttempt && turn?.conversation_state === "ESCALATED" && turn.decision.unanswered_questions.length)}>
      {unverifiedAttempt ? (
        <Card className="p-6 sm:p-8">
          <div role="alert" className="rounded-xl bg-warning-surface p-4 text-warning">
            <h1 className="flex items-center gap-2 text-xl font-bold"><AlertCircle size={24} className="shrink-0" aria-hidden="true" /> {t("unverifiedResult")}</h1>
            <p className="mt-3 leading-7">{t("unverifiedResultDetails")}</p>
          </div>
          <BusyIndicator />
          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <Button onClick={resume} disabled={busy}>{t("returnAssessment")}</Button>
            <Button variant="outline" onClick={restart} disabled={busy}>{t("restart")}</Button>
          </div>
        </Card>
      ) : !turn ? (
        <Card className="p-6 sm:p-8">
          <h1 className="text-2xl font-bold tracking-tight">{t("noResult")}</h1>
          <p className="mt-3 leading-7 text-muted-foreground">{t("noResultDescription")}</p>
          <Button asChild className="mt-6"><Link href="/assessment">{t("startAssessment")} <ArrowRight size={18} aria-hidden="true" /></Link></Button>
        </Card>
      ) : (
        <>
          <header className="mb-5">
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{t("resultTitle")}</h1>
            <p className="mt-2 leading-6 text-muted-foreground">{t("resultIntro")}</p>
          </header>
          <DecisionView result={turn} actions={<div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            {!busy && <Button asChild><Link href="/facilities"><MapPin size={18} aria-hidden="true" /> {t("facilities")}</Link></Button>}
            {turn.conversation_state === "AWAITING_ANSWER" && <Button disabled={busy} onClick={resume}>{t("resume")} <ArrowRight size={18} aria-hidden="true" /></Button>}
            <Button variant="outline" disabled={busy} onClick={correct}><SquarePen size={18} aria-hidden="true" /> {t("correctAnswers")}</Button>
            <Button variant="outline" disabled={busy} onClick={restart}><RotateCcw size={18} aria-hidden="true" /> {t("restart")}</Button>
          </div>} />
        </>
      )}
    </AssessmentFrame>
  );
}
