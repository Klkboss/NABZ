"use client";

import { ExternalLink, ShieldCheck } from "lucide-react";
import { usePreferences } from "@/components/preferences";
import { cn } from "@/lib/utils";

export const ERSS_SOURCE = "https://www.mha.gov.in/emergency-response-support-system-erss";

export function SafetyNotice({ className, compact = false }: { className?: string; compact?: boolean }) {
  const { t, locale } = usePreferences();
  return (
    <aside className={cn("rounded-2xl border border-border bg-muted p-4 sm:p-5", className)}>
      <div className="flex items-start gap-3">
        <ShieldCheck size={23} aria-hidden="true" className="mt-0.5 shrink-0 text-primary" />
        <div className="min-w-0">
          <p className="font-semibold text-foreground">{t("safetyTitle")}</p>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            <strong className="text-foreground">{t("limitation")}</strong> {t(compact ? "compactDisclosure" : "safetyDisclosure")}
          </p>
          {!compact && (
            <div className="mt-3 border-t border-border pt-3 text-sm leading-6">
              <p className="font-semibold text-foreground">{t("emergencyNotice")}</p>
              <a href={ERSS_SOURCE} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary underline underline-offset-3 focus-visible:outline-2 focus-visible:outline-ring">
                {t("emergencySource")} <ExternalLink size={14} aria-hidden="true" />
              </a>
            </div>
          )}
          {locale === "hi" && <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{t("hindiNotice")}</p>}
        </div>
      </div>
    </aside>
  );
}
