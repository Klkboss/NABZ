"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, HeartHandshake, MapPin, UsersRound } from "lucide-react";
import { usePreferences } from "@/components/preferences";
import { SafetyNotice } from "@/components/safety-notice";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export function ServicePage({ service }: { service: "wellbeing" | "facilities" | "asha" }) {
  const { t } = usePreferences();
  const Icon = service === "wellbeing" ? HeartHandshake : service === "facilities" ? MapPin : UsersRound;
  const content = service === "wellbeing" ? "wellbeingContent" : service === "facilities" ? "facilitiesContent" : "ashaContent";
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-8 sm:py-12">
      <Link href="/" className="mb-6 inline-flex min-h-11 items-center gap-2 font-semibold text-primary focus-visible:outline-2 focus-visible:outline-ring"><ArrowLeft size={18} aria-hidden="true" /> {t("returnHome")}</Link>
      <Card className="p-6 sm:p-9">
        <span className="grid size-14 place-items-center rounded-2xl bg-blue-surface text-blue"><Icon size={30} aria-hidden="true" /></span>
        {service !== "wellbeing" && <p className="mt-4 text-sm font-semibold text-primary">{t("plannedTitle")}</p>}
        <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">{t(service)}</h1>
        <p className="mt-4 text-lg leading-8 text-muted-foreground">{t(content)}</p>
        <Button asChild className="mt-7 w-full sm:w-auto"><Link href="/assessment">{t("startAssessment")} <ArrowRight size={18} aria-hidden="true" /></Link></Button>
      </Card>
      <SafetyNotice className="mt-6" />
    </div>
  );
}
