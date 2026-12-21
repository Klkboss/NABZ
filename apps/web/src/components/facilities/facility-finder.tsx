"use client";

import Link from "next/link";
import { ArrowLeft, LocateFixed, MapPin, ShieldAlert } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAssessment } from "@/components/assessment/assessment-provider";
import { usePreferences } from "@/components/preferences";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ResourceLink } from "@/components/wellbeing/support";
import { facilities, manualLocations, officialResources, type Coordinates, type Facility } from "@/lib/facilities/catalog";
import { facilityCopy as copy } from "@/lib/facilities/copy";
import { approximateLocation, isEscalated, rankFacilities } from "@/lib/facilities/ranking";
import { urgencyLabels } from "@/lib/symptom-catalog";
import { FacilityDetails, OfficialResources } from "./facility-details";
import { FacilityMap } from "./facility-map";

type Mode = Facility["provenance"];
type Manual = keyof typeof manualLocations;
type LocationState = "idle" | "locating" | "denied" | "unavailable" | "invalid" | "located";
type MapState = "hidden" | "shown" | "failed";
const fieldClass = "min-h-12 w-full rounded-xl border border-border bg-card px-3 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-ring";

export function FacilityFinder() {
  const { locale, t } = usePreferences();
  const { turn, busy, unverifiedAttempt } = useAssessment();
  const [mode, setMode] = useState<Mode>("fictional");
  const [manual, setManual] = useState<Manual>("demo");
  const [consent, setConsent] = useState(false);
  const [device, setDevice] = useState<Coordinates | null>(null);
  const [locationState, setLocationState] = useState<LocationState>("idle");
  const [mapState, setMapState] = useState<MapState>("shown");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const generation = useRef(0);
  const mapFailed = useCallback(() => setMapState("failed"), []);

  useEffect(() => () => { generation.current += 1; }, []);

  const verified = turn && !unverifiedAttempt && !busy ? turn : null;
  const urgency = verified?.decision.final_urgency ?? null;
  const previousUrgency = turn?.decision.final_urgency ?? null;
  const retainedEscalation = !verified && isEscalated(previousUrgency) ? previousUrgency : null;
  const rankingUrgency = urgency ?? retainedEscalation;
  const origin = device ?? manualLocations[manual];
  const entries = useMemo(() => rankFacilities(facilities, mode, origin, rankingUrgency), [mode, origin, rankingUrgency]);
  const selected = entries.find((entry) => entry.facility.id === selectedId) ?? entries[0];
  const escalated = isEscalated(rankingUrgency);

  function clearDevice() {
    generation.current += 1;
    setDevice(null);
    setConsent(false);
    setLocationState("idle");
    setSelectedId(null);
    setMapState(mode === "fictional" ? "shown" : "hidden");
  }

  function changeMode(next: Mode) {
    if (mode === next) return;
    clearDevice();
    setMode(next);
    setManual(next === "fictional" ? "demo" : "southDelhi");
    setMapState(next === "fictional" ? "shown" : "hidden");
  }

  function chooseManual(value: Manual) {
    clearDevice();
    setManual(value);
  }

  function requestLocation() {
    if (!consent || mode !== "published" || locationState === "locating") return;
    const currentRequest = ++generation.current;
    setConsent(false);
    setDevice(null);
    setSelectedId(null);
    setMapState("hidden");
    setLocationState("locating");
    const fail = (state: LocationState) => {
      if (generation.current === currentRequest) setLocationState(state);
    };
    try {
      if (!navigator.geolocation) { fail("unavailable"); return; }
      navigator.geolocation.getCurrentPosition((position) => {
        if (generation.current !== currentRequest) return;
        const location = approximateLocation({ latitude: position?.coords?.latitude, longitude: position?.coords?.longitude });
        if (!location) { fail("invalid"); return; }
        setDevice(location);
        setLocationState("located");
      }, (error) => fail(error.code === 1 ? "denied" : "unavailable"), {
        enableHighAccuracy: false, maximumAge: 0, timeout: 10_000,
      });
    } catch {
      fail("unavailable");
    }
  }

  const manualOptions: Manual[] = mode === "fictional" ? ["demo", "other"] : ["southDelhi", "shahdara", "other"];
  const locationError = locationState === "denied" || locationState === "unavailable" || locationState === "invalid";

  return <div className="mx-auto max-w-[1280px] space-y-5 px-4 py-6 sm:px-8 sm:py-10">
    <header>
      <Link href="/" className="mb-2 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-ring"><ArrowLeft size={18} aria-hidden="true" />{t("returnHome")}</Link>
      <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-primary"><MapPin size={18} aria-hidden="true" />{t("prototype")}</p>
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{t("facilities")}</h1>
      <p className="mt-2 max-w-3xl leading-7 text-muted-foreground">{copy.intro[locale]}</p>
    </header>
    <section aria-label={copy.context[locale]} className="space-y-2 rounded-xl border border-danger bg-danger-surface p-4 text-danger">
      <p className="flex items-start gap-2 font-bold"><ShieldAlert size={23} className="shrink-0" aria-hidden="true" />{copy.emergency[locale]}</p>
      <ResourceLink href={officialResources.emergency.source}>{t("emergencySource")}</ResourceLink>
      {rankingUrgency === "URGENT" && <p className="font-semibold">{copy.urgent[locale]}</p>}
    </section>
    <Card className="space-y-2 p-4 sm:p-5">
      <p className="text-sm font-semibold text-muted-foreground">{verified ? copy.context[locale] : copy.noContext[locale]}</p>
      {unverifiedAttempt || busy ? <p role="alert" className="font-semibold text-warning">{copy.unverified[locale]}</p> : verified && <>
        <p data-testid="facility-urgency" className="text-xl font-bold">{urgency ? urgencyLabels[urgency][locale] : t("humanReview")}</p>
        {verified.decision.human_review_required && <p className="font-semibold text-warning">{copy.review[locale]}</p>}
        {verified.conversation_state === "AWAITING_ANSWER" && <p className="font-semibold">{copy.provisional[locale]}</p>}
        <Button asChild variant="outline"><Link href="/assessment/result">{t("resultTitle")}</Link></Button>
      </>}
      {retainedEscalation && <p className="font-semibold text-warning">{copy.retained[locale]} · {urgencyLabels[retainedEscalation][locale]}</p>}
    </Card>
    <div className="grid items-start gap-4 lg:grid-cols-[340px_minmax(0,1fr)]">
      <Card className="space-y-5 p-4 sm:p-5">
        <fieldset className="space-y-2">
          <legend className="text-lg font-bold">{copy.directory[locale]}</legend>
          {(["fictional", "published"] as const).map((value) => <label key={value} className="flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border border-border p-3 text-sm font-semibold has-[:checked]:border-primary has-[:checked]:bg-muted">
            <input type="radio" name="directory-mode" className="size-5 accent-primary" checked={mode === value} onChange={() => changeMode(value)} />{copy[value][locale]}
          </label>)}
          <p className="text-sm leading-6 text-muted-foreground">{(mode === "fictional" ? copy.demoNotice : copy.realNotice)[locale]}</p>
        </fieldset>
        <section aria-labelledby="location-title" className="space-y-3 border-t border-border pt-4">
          <h2 id="location-title" className="text-lg font-bold">{copy.location[locale]}</h2>
          <label className="block space-y-1 text-sm font-semibold">
            {copy.manual[locale]}
            <select aria-label={copy.manual[locale]} className={fieldClass} value={manual} onChange={(event) => chooseManual(event.target.value as Manual)}>
              {manualOptions.map((value) => <option value={value} key={value}>{copy[value === "demo" ? "demoDistrict" : value][locale]}</option>)}
            </select>
          </label>
          <p className="text-xs leading-5 text-muted-foreground">{copy[mode === "fictional" ? "demoManualNote" : "manualNote"][locale]}</p>
          {mode === "published" && <>
            <label className="flex items-start gap-2 rounded-xl border border-border p-3 text-sm leading-6">
              <input type="checkbox" className="mt-1 size-5 shrink-0 accent-primary" checked={consent} onChange={(event) => setConsent(event.target.checked)} disabled={locationState === "locating"} />
              {copy.locationConsent[locale]}
            </label>
            <Button className="w-full whitespace-normal" disabled={!consent || locationState === "locating"} onClick={requestLocation}><LocateFixed size={18} className="shrink-0" aria-hidden="true" />{copy.useLocation[locale]}</Button>
            {locationState === "locating" && <p role="status">{copy.locating[locale]}</p>}
            {locationError && <p role="alert" className="rounded-lg bg-warning-surface p-3 text-sm font-semibold text-warning">{copy[locationState][locale]}</p>}
            {locationState === "located" && <p role="status" className="font-semibold text-primary">{copy.located[locale]}</p>}
            {(device || locationState === "locating") && <Button variant="outline" className="w-full" onClick={clearDevice}>{copy.clearLocation[locale]}</Button>}
          </>}
        </section>
      </Card>
      <div className="min-w-0 space-y-4">
        {entries.length > 0 && origin && <Card className="space-y-3 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold">{copy.map[locale]}</h2>
            {mapState === "shown" && <Button variant="outline" onClick={() => setMapState("hidden")}>{copy.hideMap[locale]}</Button>}
          </div>
          {mode === "published" && <p className="text-sm leading-6 text-muted-foreground">{copy.mapConsent[locale]}</p>}
          {mapState === "failed" && <p role="alert" className="rounded-lg bg-warning-surface p-3 text-warning">{copy.mapFailed[locale]}</p>}
          {mapState === "shown"
            ? <FacilityMap entries={entries} origin={origin} deviceLocation={device !== null} online={mode === "published"} onSelect={setSelectedId} onFailure={mapFailed} />
            : <Button variant="outline" onClick={() => setMapState("shown")}><MapPin size={18} aria-hidden="true" />{(mode === "fictional" ? copy.showDemoMap : copy.loadMap)[locale]}</Button>}
          {selected && <div className="rounded-xl bg-muted p-3" aria-live="polite">
            <p className="text-xs font-semibold text-muted-foreground">{copy.selected[locale]}</p>
            <p className="font-bold" lang="en" data-testid="selected-facility">{selected.facility.name}</p>
            <p className="text-sm">{selected.facility.address} · {selected.distanceKm.toFixed(1)} km</p>
            <a className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-4" href={`#listing-${selected.facility.id}`}>{copy.viewListing[locale]}</a>
          </div>}
        </Card>}
        <section aria-labelledby="facility-list" className="space-y-3">
          <h2 id="facility-list" className="text-xl font-bold">{copy.results[locale]} ({entries.length})</h2>
          <p className="text-sm leading-6 text-muted-foreground">{copy.ranking[locale]}</p>
          {entries.length === 0 ? <Card className="space-y-2 p-5">
            <h3 className="font-bold">{copy.noResults[locale]}</h3>
            <p className="text-sm leading-6">{copy.noResultsDetail[locale]}</p>
          </Card> : <>
            {escalated && entries.every((entry) => entry.match !== "documented") && <p role="alert" className="rounded-xl bg-warning-surface p-4 font-semibold text-warning">{copy.noMatch[locale]}</p>}
            {entries.map((entry, index) => <FacilityDetails key={entry.facility.id} entry={entry} index={index} selected={selected?.facility.id === entry.facility.id} onSelect={setSelectedId} />)}
          </>}
        </section>
      </div>
    </div>
    <OfficialResources />
    <p className="text-xs text-muted-foreground">{t("hindiNotice")}</p>
  </div>;
}
