import type { Urgency } from "@/lib/triage-contract";
import { coordinatesSchema, type Coordinates, type Facility } from "./catalog";

export type Match = "documented" | "uncertain" | "mismatch";
export type RankedFacility = { facility: Facility; distanceKm: number; match: Match };
export const radiusKm = 30;

export function approximateLocation(value: unknown): Coordinates | null {
  const result = coordinatesSchema.safeParse(value);
  if (!result.success) return null;
  return {
    latitude: Math.round(result.data.latitude * 100) / 100,
    longitude: Math.round(result.data.longitude * 100) / 100,
  };
}

export function distanceKm(from: Coordinates, to: Coordinates): number {
  const a = coordinatesSchema.parse(from);
  const b = coordinatesSchema.parse(to);
  const radians = Math.PI / 180;
  const latDiff = (b.latitude - a.latitude) * radians;
  const lonDiff = (b.longitude - a.longitude) * radians;
  const h = Math.sin(latDiff / 2) ** 2
    + Math.cos(a.latitude * radians) * Math.cos(b.latitude * radians) * Math.sin(lonDiff / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, h))));
}

export function isEscalated(urgency: Urgency | null) {
  return urgency === "EMERGENCY" || urgency === "URGENT";
}

function match(facility: Facility, escalated: boolean): Match {
  if (escalated) {
    if (facility.emergency === "documented") return "documented";
    return facility.emergency === "unavailable" ? "mismatch" : "uncertain";
  }
  return facility.services.includes("outpatient") ? "documented" : "uncertain";
}

const matchOrder: Record<Match, number> = { documented: 0, uncertain: 1, mismatch: 2 };
const hoursOrder: Record<Facility["openingHours"]["emergency"], number> = {
  "24_hours": 0, limited: 1, unknown: 2, not_applicable: 3,
};

export function rankFacilities(
  catalog: readonly Facility[], provenance: Facility["provenance"], origin: Coordinates | null, urgency: Urgency | null,
): RankedFacility[] {
  if (!origin || !coordinatesSchema.safeParse(origin).success) return [];
  const escalated = isEscalated(urgency);
  const ranked = catalog.flatMap((facility) => {
    if (facility.provenance !== provenance || !facility.coordinates || !coordinatesSchema.safeParse(facility.coordinates).success) return [];
    const distance = distanceKm(origin, facility.coordinates);
    return distance <= radiusKm ? [{ facility, distanceKm: distance, match: match(facility, escalated) }] : [];
  });
  // Capability and the relevant published hours outrank geographical proximity.
  const hours = (facility: Facility) => hoursOrder[escalated ? facility.openingHours.emergency : facility.openingHours.routine];
  return ranked.sort((a, b) => matchOrder[a.match] - matchOrder[b.match]
    || hours(a.facility) - hours(b.facility) || a.distanceKm - b.distanceKm
    || a.facility.id.localeCompare(b.facility.id));
}

// Destination only, so opening a directions service does not transmit device coordinates.
export function directionsUrl(facility: Facility): string | null {
  if (facility.provenance !== "published" || !facility.coordinates) return null;
  const coordinate = coordinatesSchema.safeParse(facility.coordinates);
  if (!coordinate.success) return null;
  const destination = `${coordinate.data.latitude},${coordinate.data.longitude}`;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
}
