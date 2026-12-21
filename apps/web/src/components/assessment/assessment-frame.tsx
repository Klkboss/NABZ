"use client";

import type { ReactNode } from "react";
import { Check, ClipboardList, ListChecks, MessageCircleQuestion, ShieldCheck, Stethoscope } from "lucide-react";
import { cn } from "@/lib/utils";
import { usePreferences } from "@/components/preferences";
import { SafetyNotice } from "@/components/safety-notice";
import type { AssessmentStep } from "./assessment-provider";

const steps = [
  { id: "consent", label: "consentStep", icon: ShieldCheck },
  { id: "input", label: "inputStep", icon: ClipboardList },
  { id: "confirm", label: "confirmationStep", icon: ListChecks },
  { id: "followup", label: "questionsStep", icon: MessageCircleQuestion },
  { id: "result", label: "resultStep", icon: Stethoscope },
] as const;

export function AssessmentFrame({ step, children, followupPaused = false }: {
  step: AssessmentStep; children: ReactNode; followupPaused?: boolean;
}) {
  const { t } = usePreferences();
  const index = steps.findIndex((item) => item.id === (step === "correction" ? "confirm" : step));
  return (
    <div className="mx-auto grid max-w-[1200px] gap-5 px-4 py-6 sm:px-8 sm:py-10 lg:grid-cols-[250px_minmax(0,1fr)] lg:gap-8">
      <aside aria-label={t("progress")} className="min-w-0 lg:space-y-5">
        <div className="rounded-2xl border border-border bg-card p-4 lg:p-5">
          <p className="mb-3 text-xs font-bold tracking-wider text-primary uppercase">{t("progress")}</p>
          <div className="lg:hidden">
            <div className="flex items-center justify-between gap-2 text-sm font-semibold">
              <span>{t(steps[index].label)}</span><span>{index + 1} / {steps.length}</span>
            </div>
            <div aria-hidden="true" className="mt-3 grid grid-cols-5 gap-1.5">
              {steps.map((item, position) => <span key={item.id} className={cn("h-1.5 rounded-full",
                item.id === "followup" && followupPaused ? "bg-warning" : position <= index ? "bg-primary" : "bg-border")} />)}
            </div>
            {followupPaused && <p className="mt-2 text-xs font-semibold text-warning">{t("followupPaused")}</p>}
          </div>
          <ol className="hidden space-y-2 lg:block">
            {steps.map(({ id, label, icon: Icon }, position) => (
              <li key={id} aria-current={position === index ? "step" : undefined}
                className={cn("flex items-center gap-3 rounded-xl px-2 py-2.5 text-sm font-semibold",
                  position === index ? "bg-muted text-primary" : "text-muted-foreground")}>
                <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg",
                  position === index ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>
                  {position < index && !(id === "followup" && followupPaused) ? <Check size={18} aria-hidden="true" /> : <Icon size={18} aria-hidden="true" />}
                </span>
                {id === "followup" && followupPaused ? <span className="text-warning">{t("followupPaused")}</span> : t(label)}
              </li>
            ))}
          </ol>
        </div>
        <SafetyNotice compact className="hidden lg:block" />
      </aside>
      <div className="min-w-0">{children}</div>
      <SafetyNotice compact className="lg:hidden" />
    </div>
  );
}
