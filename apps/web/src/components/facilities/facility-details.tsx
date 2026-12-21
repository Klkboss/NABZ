"use client";

import { ExternalLink, MapPin } from "lucide-react";
import { usePreferences } from "@/components/preferences";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { facilityCatalogVersion, officialResources } from "@/lib/facilities/catalog";
import { facilityCopy as copy } from "@/lib/facilities/copy";
import { directionsUrl, type RankedFacility } from "@/lib/facilities/ranking";
import { cn } from "@/lib/utils";
import { ResourceLink } from "@/components/wellbeing/support";

export function OfficialResources() {
  const { locale } = usePreferences();
  const { emergency, mentalHealth, teleconsultation } = officialResources;
  return <section aria-labelledby="official-resources" className="space-y-3">
    <h2 id="official-resources" className="text-xl font-bold">{copy.resources[locale]}</h2>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <Card className="p-4">
        <p className="text-2xl font-bold text-danger">{emergency.phone}</p>
        <p className="font-semibold">{copy.erss[locale]}</p>
        <ResourceLink href={emergency.source}>{copy.officialSource[locale]}</ResourceLink>
        <p className="text-xs text-muted-foreground">{copy.sourceChecked[locale]} {emergency.verifiedOn}</p>
      </Card>
      <Card className="p-4">
        <p className="text-2xl font-bold text-primary">{mentalHealth.phone}</p>
        <p className="font-semibold">{mentalHealth.alternate}</p>
        <p className="mt-1 font-semibold">{copy.telemanas[locale]}</p>
        <ResourceLink href={mentalHealth.source}>{copy.officialSource[locale]}</ResourceLink>
        <p className="text-xs text-muted-foreground">{copy.sourceChecked[locale]} {mentalHealth.verifiedOn}</p>
      </Card>
      <Card className="p-4">
        <p className="font-bold">{copy.esanjeevani[locale]}</p>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">{copy.teleNotice[locale]}</p>
        <ResourceLink href={teleconsultation.additionalSources[0]}>{copy.portal[locale]}</ResourceLink>
        <ResourceLink href={teleconsultation.sourceUrl!}>{copy.officialSource[locale]}</ResourceLink>
        <p className="text-xs text-muted-foreground">{copy.sourceChecked[locale]} {teleconsultation.verifiedOn}</p>
      </Card>
    </div>
  </section>;
}

export function FacilityDetails({ entry, index, selected, onSelect }: {
  entry: RankedFacility; index: number; selected: boolean; onSelect: (id: string) => void;
}) {
  const { locale } = usePreferences();
  const { facility, match, distanceKm } = entry;
  const demo = facility.provenance === "fictional";
  const directions = directionsUrl(facility);
  const emergency = facility.emergency === "unavailable" ? copy.unavailableCapability : copy[facility.emergency];
  const matchLabel = match === "documented" ? copy.match : match === "uncertain" ? copy.uncertainMatch : copy.mismatch;
  const hoursText = (hours: typeof facility.openingHours.emergency) => demo && hours === "24_hours"
    ? (locale === "hi" ? "24 घंटे (काल्पनिक)" : "24 hours (simulated)") : copy[hours][locale];
  return <Card id={`listing-${facility.id}`} data-testid="facility-card" data-facility-id={facility.id} className={cn("scroll-mt-24 space-y-3 p-4 sm:p-5", selected && "border-primary ring-1 ring-primary")}>
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-muted-foreground">{demo ? copy.fictional[locale] : copy.published[locale]} · {copy[facility.type][locale]}</p>
        <h3 lang="en" className="mt-1 flex items-start gap-2 text-lg font-bold"><span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary text-sm text-primary-foreground">{index + 1}</span>{facility.name}</h3>
        <p lang="en" className="mt-1 text-sm text-muted-foreground">{facility.address}</p>
      </div>
      <span className="rounded-lg bg-muted px-2 py-1 text-sm font-bold">{distanceKm.toFixed(1)} km</span>
    </div>
    <p className="text-xs text-muted-foreground">{copy.distance[locale]}</p>
    <p data-testid="facility-match" className={cn("rounded-lg px-3 py-2 text-sm font-semibold", match === "documented" ? "bg-muted text-primary" : "bg-warning-surface text-warning")}>{matchLabel[locale]}</p>
    <dl className="grid gap-3 text-sm sm:grid-cols-2">
      <div><dt className="font-semibold">{copy.services[locale]}</dt><dd>{facility.services.map((service) => copy[service === "emergency" ? "emergencyService" : service][locale]).join(" · ")}</dd></div>
      <div><dt className="font-semibold">{copy.emergencyCapability[locale]}</dt><dd data-testid="emergency-capability">{emergency[locale]}</dd></div>
      <div><dt className="font-semibold">{copy.emergencyHours[locale]}</dt><dd data-testid="emergency-hours">{hoursText(facility.openingHours.emergency)}</dd></div>
      <div><dt className="font-semibold">{copy.routineHours[locale]}</dt><dd data-testid="routine-hours">{hoursText(facility.openingHours.routine)}</dd></div>
    </dl>
    {demo ? <p className="text-xs text-muted-foreground">{copy.simulatedRecord[locale]} · v{facilityCatalogVersion}</p> : <>
      <p className="text-sm"><strong>{copy.contact[locale]}</strong> · {facility.phone ?? copy.noContact[locale]}</p>
      <p className="text-xs text-muted-foreground">{copy.sourceChecked[locale]} {facility.verifiedOn}</p>
      <div className="flex flex-wrap gap-x-4 text-sm">
        <ResourceLink href={facility.sourceUrl!}>{copy.officialSource[locale]}</ResourceLink>
        {facility.additionalSources.map((url, i) => <ResourceLink key={url} href={url}>{copy.additionalSource[locale]} {i + 1}</ResourceLink>)}
        <ResourceLink href={facility.coordinateSource!}>{copy.coordinateSource[locale]}</ResourceLink>
        <ResourceLink href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</ResourceLink>
      </div>
    </>}
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" aria-pressed={selected} onClick={() => onSelect(facility.id)}><MapPin size={16} aria-hidden="true" /> {selected ? copy.selected[locale] : copy.select[locale]}</Button>
      {directions && <Button variant="outline" asChild><a href={directions} target="_blank" rel="noopener noreferrer">{copy.directions[locale]} <ExternalLink size={15} aria-hidden="true" /></a></Button>}
    </div>
    {directions && <p className="text-xs leading-5 text-muted-foreground">{copy.directionsNote[locale]}</p>}
  </Card>;
}
