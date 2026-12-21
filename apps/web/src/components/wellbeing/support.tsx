"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, HeartHandshake, ShieldAlert } from "lucide-react";
import { usePreferences } from "@/components/preferences";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { wellbeingCopy as copy } from "@/lib/wellbeing/copy";
import { useWellbeing } from "./wellbeing-provider";

const whoSafety = "https://www.who.int/news-room/questions-and-answers/item/suicide";

export function ResourceLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 font-semibold text-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring">
    {children}<ExternalLink className="shrink-0" size={15} aria-hidden="true" />
  </a>;
}

export function SupportResources() {
  const { locale } = usePreferences();
  return <section aria-label={copy.support[locale]} className="space-y-3">
    <h2 className="text-xl font-bold">{copy.support[locale]}</h2>
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="rounded-xl border border-border bg-card p-4">
        <p className="text-2xl font-bold text-primary">14416</p>
        <ResourceLink href="https://telemanas.mohfw.gov.in/home">{copy.telemanas[locale]}</ResourceLink>
      </div>
      <div className="rounded-xl border border-border bg-card p-4">
        <p className="text-2xl font-bold text-danger">112</p>
        <ResourceLink href="https://www.mha.gov.in/emergency-response-support-system-erss">{copy.emergency[locale]}</ResourceLink>
      </div>
    </div>
    <p className="text-sm text-muted-foreground">{copy.noCalls[locale]}</p>
  </section>;
}

export function EducationalResources() {
  const { locale } = usePreferences();
  return <Card className="space-y-3 p-5 sm:p-6">
    <h2 className="text-xl font-bold">{copy.learn[locale]}</h2>
    <ul className="space-y-1">
      <li><ResourceLink href="https://www.who.int/news-room/fact-sheets/detail/depression">{copy.depression[locale]}</ResourceLink></li>
      <li><ResourceLink href="https://www.who.int/en/news-room/fact-sheets/detail/anxiety-disorders">{copy.anxiety[locale]}</ResourceLink></li>
      <li><ResourceLink href={whoSafety}>{copy.whoSafety[locale]}</ResourceLink></li>
    </ul>
  </Card>;
}

export function CrisisScreen() {
  const { locale, t } = usePreferences();
  const { dispatch } = useWellbeing();
  const router = useRouter();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);

  return <div className="mx-auto max-w-3xl space-y-5 px-4 py-8 sm:px-8 sm:py-12" data-testid="crisis-screen">
    <Card className="border-danger bg-danger-surface p-5 sm:p-8">
      <div className="flex items-center gap-3 text-danger"><ShieldAlert size={25} aria-hidden="true" /><span className="text-sm font-bold">{t("fictionalOnly")}</span></div>
      <h1 ref={heading} tabIndex={-1} className="mt-4 text-3xl font-bold tracking-tight focus:outline-none">{copy.crisisTitle[locale]}</h1>
      <p role="alert" className="mt-4 text-lg leading-8" data-testid="crisis-message">{copy.crisisBody[locale]}</p>
      <p className="mt-4 text-sm leading-6 text-muted-foreground">{copy.crisisNotice[locale]}</p>
      <ResourceLink href={whoSafety}>{copy.whoSafety[locale]}</ResourceLink>
    </Card>
    <SupportResources />
    <Card className="flex flex-col gap-3 p-5 sm:p-6">
      <HeartHandshake className="text-primary" size={26} aria-hidden="true" />
      <p className="leading-7">{copy.supportIntro[locale]}</p>
      <Button variant="outline" className="self-start whitespace-normal" onClick={() => { dispatch({ type: "delete" }); router.replace("/wellbeing"); }}>{copy.endCrisis[locale]}</Button>
    </Card>
  </div>;
}
