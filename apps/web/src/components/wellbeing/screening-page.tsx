"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Brain, HeartHandshake, ShieldCheck } from "lucide-react";
import { usePreferences } from "@/components/preferences";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { forms, itemCounts, instrumentNames, instrumentIds, scores, attribution, scoringSources, scoreQuestionnaire, type InstrumentId, type Score } from "@/lib/wellbeing/instruments";
import { wellbeingCopy as copy } from "@/lib/wellbeing/copy";
import type { Locale } from "@/lib/i18n";
import { useWellbeing } from "./wellbeing-provider";
import { EducationalResources, ResourceLink, SupportResources } from "./support";

export function ScreeningPage() {
  const { locale, t } = usePreferences();
  const { state, dispatch } = useWellbeing();
  const [chosen, setChosen] = useState<InstrumentId | null>(null);
  const [language, setLanguage] = useState<Locale>(locale);
  const [consent, setConsent] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const active = state.kind === "screening" ? state : null;
  const stage = active?.stage;
  const index = active?.index;
  useEffect(() => { if (stage || chosen) heading.current?.focus(); }, [stage, index, chosen]);

  function choose(instrument: InstrumentId, formLanguage = locale) {
    setChosen(instrument);
    setLanguage(formLanguage);
    setConsent(false);
    setDeleted(false);
  }

  function exit(restart = false) {
    dispatch({ type: "delete" });
    setConsent(false);
    setDeleted(true);
    if (restart && active) choose(active.instrument, active.language);
    else setChosen(null);
  }

  const instrument = active?.instrument ?? chosen;
  const form = instrument ? forms[instrument][active?.language ?? language] : null;
  const answerCount = active?.answers.filter((answer) => answer !== null).length ?? 0;
  const result = active?.stage === "summary" ? scoreQuestionnaire(active.instrument, active.answers) : null;
  const impactQuestion = active?.stage === "impact" ? form?.impact : undefined;

  return <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-8 sm:py-12">
    <div>
      {!active && <Link href="/" className="mb-4 inline-flex min-h-11 items-center gap-2 font-semibold text-primary focus-visible:outline-2 focus-visible:outline-ring"><ArrowLeft size={18} aria-hidden="true" />{t("returnHome")}</Link>}
      <div className="flex flex-wrap items-center gap-3">
        <span className="grid size-12 place-items-center rounded-xl bg-blue-surface text-blue"><HeartHandshake size={26} aria-hidden="true" /></span>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{t("wellbeing")}</h1>
      </div>
      <p className="mt-4 max-w-3xl leading-7 text-muted-foreground">{copy.intro[locale]}</p>
    </div>

    {deleted && <p role="status" className="rounded-xl bg-muted p-4 text-sm font-semibold">{copy.deleted[locale]}</p>}

    {!active && !chosen && <section aria-label={copy.choose[locale]}>
      <h2 className="text-xl font-bold">{copy.choose[locale]}</h2>
      <div className="mt-3 grid gap-4 sm:grid-cols-2">
        {instrumentIds.map((id) => <Card key={id} className="flex flex-col gap-3 p-5 sm:p-6">
          <Brain className="text-primary" size={25} aria-hidden="true" />
          <h3 className="text-2xl font-bold">{instrumentNames[id]}</h3>
          <p className="font-semibold">{copy[id][locale]}</p>
          <p className="text-sm text-muted-foreground">{itemCounts[id]} {copy.questions[locale]}</p>
          <Button className="mt-2 w-full" onClick={() => choose(id)}>{instrumentNames[id]} <ArrowRight size={18} aria-hidden="true" /></Button>
        </Card>)}
      </div>
    </section>}

    {!active && chosen && form && <Card className="space-y-5 p-5 sm:p-8">
      <h2 ref={heading} tabIndex={-1} className="text-2xl font-bold focus:outline-none">{instrumentNames[chosen]} · {copy.about[locale]}</h2>
      <p className="leading-7">{copy.screeningLimit[locale]}</p>
      <label className="block font-semibold" htmlFor="wellbeing-language">{copy.formLanguage[locale]}</label>
      <select id="wellbeing-language" value={language} onChange={(event) => setLanguage(event.target.value as Locale)} className="min-h-12 w-full rounded-xl border border-border bg-card px-3 font-medium sm:w-auto">
        <option value="en">English</option><option value="hi">हिन्दी</option>
      </select>
      <p className="text-sm leading-6 text-muted-foreground">{copy.languageNote[locale]}</p>
      <ResourceLink href={form.source}>{copy.source[locale]}</ResourceLink>
      <div className="rounded-xl bg-muted p-4">
        <ShieldCheck className="mb-2 text-primary" aria-hidden="true" />
        <p className="text-sm leading-6">{copy.privacy[locale]}</p>
        <label className="mt-4 flex min-h-12 items-start gap-3 font-semibold">
          <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} className="mt-1 size-5 shrink-0 accent-primary" />
          {copy.consent[locale]}
        </label>
      </div>
      <div className="flex flex-wrap gap-3">
        <Button disabled={!consent} onClick={() => dispatch({ type: "start", instrument: chosen, language, consent: true })}>{copy.begin[locale]}<ArrowRight size={18} aria-hidden="true" /></Button>
        <Button variant="outline" onClick={() => { setChosen(null); setConsent(false); }}>{copy.back[locale]}</Button>
      </div>
    </Card>}

    {active && form && <>
      <Card className="space-y-5 p-5 sm:p-8" aria-label={instrumentNames[active.instrument]}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-bold text-primary">{instrumentNames[active.instrument]} · {active.language === "en" ? "English" : "हिन्दी"}</span>
          <span className="text-sm font-semibold text-muted-foreground">{answerCount}/{itemCounts[active.instrument]} {copy.answered[locale]}</span>
        </div>
        <progress aria-label={copy.answered[locale]} value={answerCount} max={itemCounts[active.instrument]} className="h-3 w-full accent-primary" />
        {stage === "questions" && <>
          <p className="text-sm font-semibold text-muted-foreground">{copy.progress[locale]} {active.index + 1}/{form.items.length}</p>
          <p lang={active.language} className="leading-7 text-muted-foreground">{form.prompt}</p>
          <h2 ref={heading} tabIndex={-1} lang={active.language} className="text-xl font-bold leading-relaxed focus:outline-none sm:text-2xl" data-testid="screening-question">{form.items[active.index]}</h2>
          <ResponseButtons labels={form.responses} language={active.language} previous={active.answers[active.index]} onAnswer={(value) => dispatch({ type: "answer", index: active.index, value })} />
          <div className="flex flex-wrap justify-between gap-3">
            <Button variant="outline" disabled={active.index === 0} onClick={() => dispatch({ type: "previous" })}><ArrowLeft size={18} aria-hidden="true" />{copy.previous[locale]}</Button>
            <Button variant="ghost" onClick={() => dispatch({ type: "answer", index: active.index, value: null })}>{copy.skip[locale]}</Button>
          </div>
        </>}
        {stage === "impact" && impactQuestion && <>
          <p className="font-semibold text-muted-foreground">{copy.impact[locale]}</p>
          <h2 ref={heading} tabIndex={-1} lang={active.language} className="text-xl font-bold leading-relaxed focus:outline-none">{impactQuestion.prompt}</h2>
          <ResponseButtons labels={impactQuestion.responses} language={active.language} previous={active.impact} onAnswer={(value) => dispatch({ type: "impact", value })} />
          <div className="flex flex-wrap justify-between gap-3">
            <Button variant="outline" onClick={() => dispatch({ type: "previous" })}>{copy.previous[locale]}</Button>
            <Button variant="ghost" onClick={() => dispatch({ type: "impact", value: null })}>{copy.skip[locale]}</Button>
          </div>
        </>}
        {stage === "summary" && <>
          <h2 ref={heading} tabIndex={-1} className="text-2xl font-bold focus:outline-none">{copy.summary[locale]}</h2>
          {result ? <div className="space-y-3 rounded-xl bg-muted p-5" data-testid="screening-result">
            <p className="text-sm font-semibold">{copy.complete[locale]}</p>
            <p className="text-4xl font-bold tabular-nums" data-testid="screening-score">{result.total} <span className="text-xl text-muted-foreground">/ {result.maximum}</span></p>
            <p className="text-xl font-bold text-primary">{copy[result.severity][locale]}</p>
            <p className="leading-7">{copy.explanation[locale]}</p>
            {result.total >= 10 && <p className="font-semibold">{copy.furtherReview[locale]}</p>}
          </div> : <div className="rounded-xl bg-warning-surface p-5 text-warning" data-testid="incomplete-result">
            <p className="font-bold">{copy.incomplete[locale]}</p><p className="mt-2 leading-7">{copy.incompleteBody[locale]}</p>
          </div>}
          {active.impact !== null && form.impact && <p className="text-sm"><strong>{copy.impact[locale]}</strong> <span lang={active.language}>{form.impact.responses[active.impact]}</span></p>}
          <p className="text-sm leading-6 text-muted-foreground">{copy.screeningLimit[locale]}</p>
          <ResourceLink href={scoringSources[active.instrument]}>{copy.scoring[locale]}</ResourceLink>
          <div><Button variant="outline" onClick={() => dispatch({ type: "previous" })}>{copy.previous[locale]}</Button></div>
        </>}
        <div className="flex flex-wrap gap-2 border-t border-border pt-4">
          <Button variant="outline" onClick={() => exit()}>{copy.exit[locale]}</Button>
          <Button variant="outline" onClick={() => exit(true)}>{copy.restart[locale]}</Button>
          <Button variant="ghost" className="text-danger" onClick={() => dispatch({ type: "crisis" })}>{copy.helpNow[locale]}</Button>
        </div>
        <p className="text-xs leading-5 text-muted-foreground" lang="en">{attribution}</p>
        <ResourceLink href={form.source}>{copy.source[locale]}</ResourceLink>
      </Card>
    </>}

    <Card className="space-y-4 p-5 sm:p-6">
      <p className="leading-7">{copy.supportIntro[locale]}</p>
      <SupportResources />
    </Card>
    <EducationalResources />
  </div>;
}

function ResponseButtons({ labels, language, previous, onAnswer }: { labels: readonly string[]; language: Locale; previous: Score | null; onAnswer: (score: Score) => void }) {
  const { locale } = usePreferences();
  return <div className="grid gap-3" role="group" aria-label={locale === "en" ? "Response options" : "उत्तर विकल्प"}>
    {scores.map((value) => <Button key={value} lang={language} variant={previous === value ? "secondary" : "outline"} className="min-h-14 justify-start whitespace-normal text-left text-base" onClick={() => onAnswer(value)} data-testid={`response-${value}`}>
      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-muted text-sm font-bold text-foreground">{value}</span>
      <span className="flex-1">{labels[value]}</span>
      {previous === value && <span lang={locale} className="text-xs text-muted-foreground">{copy.selected[locale]}</span>}
    </Button>)}
  </div>;
}
