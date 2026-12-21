"use client";

import { useEffect, useRef, useState } from "react";
import type { Map as LeafletMap } from "leaflet";
import type { Coordinates } from "@/lib/facilities/catalog";
import type { RankedFacility } from "@/lib/facilities/ranking";
import { facilityCopy as copy } from "@/lib/facilities/copy";
import { usePreferences } from "@/components/preferences";

type Props = {
  entries: RankedFacility[];
  origin: Coordinates;
  deviceLocation: boolean;
  online: boolean;
  onSelect: (id: string) => void;
  onFailure: () => void;
};

export function FacilityMap({ entries, origin, deviceLocation, online, onSelect, onFailure }: Props) {
  const { locale } = usePreferences();
  const container = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const referenceLabel = copy[!online ? "demoReference" : deviceLocation ? "located" : "reference"][locale];

  useEffect(() => {
    let cancelled = false;
    let map: LeafletMap | undefined;
    let timeout: ReturnType<typeof setTimeout>;
    const fail = () => { if (!cancelled) onFailure(); };
    const startTimeout = () => {
      clearTimeout(timeout);
      timeout = setTimeout(fail, 10_000);
    };
    const loaded = () => {
      clearTimeout(timeout);
      if (!cancelled) setReady(true);
    };
    startTimeout();

    async function initialize() {
      try {
        const L = await import("leaflet");
        if (cancelled || !container.current) return;
        map = L.map(container.current, { scrollWheelZoom: false, zoomControl: true, maxZoom: 18, minZoom: 2 });
        const points = [L.latLng(origin.latitude, origin.longitude)];
        L.marker(points[0], {
          title: referenceLabel, alt: referenceLabel,
          icon: L.divIcon({ className: "nabz-location-marker", iconSize: [18, 18], iconAnchor: [9, 9] }),
        }).addTo(map).bindTooltip(referenceLabel);
        entries.forEach(({ facility }, index) => {
          if (!facility.coordinates) return;
          const point = L.latLng(facility.coordinates.latitude, facility.coordinates.longitude);
          points.push(point);
          const marker = L.marker(point, {
            title: facility.name, alt: facility.name,
            icon: L.divIcon({ className: "nabz-facility-marker", html: String(index + 1), iconSize: [32, 32], iconAnchor: [16, 16] }),
          }).addTo(map!);
          marker.on("click", () => onSelect(facility.id));
        });
        map.fitBounds(L.latLngBounds(points), { padding: [28, 28], maxZoom: 15, animate: false });
        if (online) {
          // Direct viewport requests, normal browser caching and an origin Referer.
          // No background downloads, proxy, geocoder or location coordinates in URLs.
          const tiles = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>',
            maxZoom: 18, referrerPolicy: "strict-origin-when-cross-origin", keepBuffer: 1,
          });
          tiles.on("tileerror", fail);
          tiles.on("loading", startTimeout);
          tiles.on("load", loaded);
          tiles.addTo(map);
        } else {
          loaded();
        }
      } catch {
        fail();
      }
    }
    void initialize();
    return () => {
      cancelled = true;
      clearTimeout(timeout);
      map?.remove();
    };
  }, [entries, origin, online, onSelect, onFailure, referenceLabel]);

  return <div className="space-y-2">
    {!ready && <p role="status" className="text-sm text-muted-foreground">{copy.mapLoading[locale]}</p>}
    {!online && <p className="text-sm font-bold text-warning">{copy.demoMap[locale]}</p>}
    <div ref={container} data-testid="facility-map" role="region" aria-label={copy.map[locale]}
      className={`nabz-map relative z-0 h-[320px] w-full overflow-hidden rounded-xl border border-border bg-muted sm:h-[400px] ${online ? "" : "nabz-demo-map"}`} />
    <p className="flex items-center gap-2 text-sm text-muted-foreground"><span className="inline-block size-3 rounded-full bg-blue" />{referenceLabel}</p>
    {online && <a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm font-semibold text-primary underline">{copy.mapIssue[locale]}</a>}
  </div>;
}
