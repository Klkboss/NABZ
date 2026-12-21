"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ClipboardList, HeartHandshake, MapPin, ShieldCheck, UsersRound, UserRoundCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { HealthPanel } from "@/components/health-panel";
import { SafetyNotice } from "@/components/safety-notice";
import { usePreferences } from "@/components/preferences";

export default function Home() {
  const { t } = usePreferences();
  const services = [
    { icon: HeartHandshake, title: t("wellbeing"), desc: t("wellbeingDesc"), href: "/wellbeing", upcoming: false },
    { icon: MapPin, title: t("facilities"), desc: t("facilitiesDesc"), href: "/facilities", upcoming: false },
    { icon: UsersRound, title: t("asha"), desc: t("ashaDesc"), href: "/asha", upcoming: false },
  ];

  return (
    <div className="mx-auto max-w-[1280px] px-4 pb-16 pt-5 sm:px-8 sm:pt-8">
      <section aria-labelledby="hero-title" className="grid items-center gap-6 rounded-[28px] border border-border bg-card p-5 sm:gap-10 sm:p-8 lg:grid-cols-[1.04fr_0.96fr] lg:p-10">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1.5 text-xs font-bold tracking-wide text-primary">
            <ShieldCheck size={15} aria-hidden="true" /> {t("prototype")} · SnowCode 2026
          </p>
          <h1 id="hero-title" className="mt-5 text-[2.1rem] font-bold leading-[1.17] tracking-[-0.045em] sm:text-5xl lg:text-[3.35rem]">
            {t("sloganStart")}{" "}<span className="text-primary">{t("sloganEnd")}</span>
          </h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">{t("heroDescription")}</p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Button asChild className="min-h-13 text-base"><Link href="/assessment">{t("startAssessment")} <ArrowRight size={19} aria-hidden="true" /></Link></Button>
            <Button asChild variant="outline" className="min-h-13 text-base"><Link href="/dashboard">{t("exploreDemos")}</Link></Button>
          </div>
          <div className="mt-7 flex flex-wrap gap-x-5 gap-y-3 text-sm font-medium text-muted-foreground">
            <span className="inline-flex items-center gap-1.5"><ClipboardList size={18} className="text-primary" aria-hidden="true" />{t("structured")}</span>
            <span className="inline-flex items-center gap-1.5"><UserRoundCheck size={18} className="text-primary" aria-hidden="true" />{t("privateSession")}</span>
          </div>
        </div>
        <figure className="relative min-w-0">
          <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-muted">
            <Image src="/images/community-care.png" alt={t("imageAlt")} fill preload
              sizes="(min-width: 1024px) 520px, (min-width: 640px) 90vw, 90vw" className="object-cover" />
          </div>
          <figcaption className="absolute bottom-3 left-3 rounded-lg bg-card/95 px-3 py-1.5 text-xs font-medium text-foreground">
            {t("illustration")}
          </figcaption>
        </figure>
      </section>

      <section className="mt-10 sm:mt-13" aria-labelledby="services-heading">
        <h2 id="services-heading" className="text-2xl font-bold tracking-tight sm:text-3xl">{t("servicesTitle")}</h2>
        <div className="mt-5 grid gap-4 md:grid-cols-3">
          {services.map(({ icon: Icon, title, desc, href, upcoming }) => (
            <Card key={href} className="flex min-w-0 flex-col gap-4 p-5 sm:p-6">
              <div className="flex items-start justify-between gap-2">
                <span className="grid size-12 place-items-center rounded-xl bg-blue-surface text-blue"><Icon size={25} aria-hidden="true" /></span>
                {upcoming && <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground">{t("upcoming")}</span>}
              </div>
              <div className="flex-1">
                <h3 className="text-xl font-bold leading-snug tracking-tight">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{desc}</p>
              </div>
              <Link href={href} aria-label={`${t("learnMore")} — ${title}`} className="inline-flex min-h-11 items-center justify-between gap-2 rounded-lg border-t border-border pt-2 text-sm font-bold text-primary focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2">
                {t("learnMore")} <ArrowRight size={18} aria-hidden="true" />
              </Link>
            </Card>
          ))}
        </div>
      </section>

      <section className="mt-10 grid items-start gap-5 lg:grid-cols-[1.1fr_0.9fr]" aria-label={t("systemStatus")}>
        <SafetyNotice />
        <HealthPanel />
      </section>
    </div>
  );
}

