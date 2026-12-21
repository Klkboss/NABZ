import { z } from "zod";

export const coordinatesSchema = z.strictObject({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});
export type Coordinates = z.infer<typeof coordinatesSchema>;

const httpsUrl = z.url({ protocol: /^https$/ });
const hours = z.enum(["24_hours", "limited", "unknown", "not_applicable"]);
export const facilitySchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(1),
  type: z.enum(["hospital", "phc", "chc", "clinic", "teleconsultation"]),
  address: z.string().min(1),
  coordinates: coordinatesSchema.nullable(),
  services: z.array(z.enum(["emergency", "outpatient", "diagnostics", "inpatient", "cancer_care", "teleconsultation"])).min(1),
  emergency: z.enum(["documented", "unavailable", "unknown"]),
  openingHours: z.strictObject({ emergency: hours, routine: hours }),
  phone: z.string().regex(/^\+?[0-9-]{3,20}$/).nullable(),
  sourceUrl: httpsUrl.nullable(),
  additionalSources: z.array(httpsUrl),
  coordinateSource: httpsUrl.nullable(),
  verifiedOn: z.iso.date().nullable(),
  provenance: z.enum(["fictional", "published"]),
}).refine((facility) => {
  const physical = facility.type !== "teleconsultation";
  if (physical !== (facility.coordinates !== null)) return false;
  if (facility.emergency === "documented" && (!physical || !facility.services.includes("emergency"))) return false;
  if (facility.emergency !== "documented" && facility.services.includes("emergency")) return false;
  if (facility.emergency !== "documented" && ["24_hours", "limited"].includes(facility.openingHours.emergency)) return false;
  if (facility.provenance === "fictional") {
    return facility.id.startsWith("demo-") && facility.phone === null && facility.sourceUrl === null
      && facility.verifiedOn === null && facility.coordinateSource === null && facility.additionalSources.length === 0;
  }
  return Boolean(!facility.id.startsWith("demo-") && facility.sourceUrl && facility.verifiedOn && (!physical || facility.coordinateSource));
}, "Inconsistent facility provenance or capability");

export type Facility = z.infer<typeof facilitySchema>;
const catalogSchema = z.array(facilitySchema).refine((entries) => new Set(entries.map((entry) => entry.id)).size === entries.length);
export const facilityCatalogVersion = "1.0.0";
const date = "2026-12-21";

const fictional = {
  provenance: "fictional", phone: null, sourceUrl: null, additionalSources: [],
  coordinateSource: null, verifiedOn: null,
} as const;

// These deliberately synthetic coordinates are used solely for the tile-free demo.
export const demoCenter: Coordinates = { latitude: 0, longitude: 0 };
export const facilities = catalogSchema.parse([
  {
    ...fictional, id: "demo-hospital", name: "Fictional Nova Hospital", type: "hospital",
    address: "Demo district · Site A", coordinates: { latitude: 0.035, longitude: 0.025 },
    services: ["emergency", "outpatient", "diagnostics", "inpatient"], emergency: "documented",
    openingHours: { emergency: "24_hours", routine: "limited" },
  },
  {
    ...fictional, id: "demo-chc", name: "Fictional Community Health Centre", type: "chc",
    address: "Demo district · Site B", coordinates: { latitude: 0.015, longitude: -0.015 },
    services: ["emergency", "outpatient"], emergency: "documented",
    openingHours: { emergency: "limited", routine: "limited" },
  },
  {
    ...fictional, id: "demo-phc", name: "Fictional Primary Health Centre", type: "phc",
    address: "Demo district · Site C", coordinates: { latitude: -0.015, longitude: 0.02 },
    services: ["outpatient"], emergency: "unknown",
    openingHours: { emergency: "unknown", routine: "unknown" },
  },
  {
    ...fictional, id: "demo-clinic", name: "Fictional Local Clinic", type: "clinic",
    address: "Demo district · Site D", coordinates: { latitude: 0.004, longitude: 0.003 },
    services: ["outpatient"], emergency: "unavailable",
    openingHours: { emergency: "not_applicable", routine: "limited" },
  },
  {
    id: "safdarjung", name: "VMMC & Safdarjung Hospital", type: "hospital",
    address: "Ring Road, Ansari Nagar West, New Delhi 110029",
    coordinates: { latitude: 28.56725, longitude: 77.20509 },
    services: ["emergency", "outpatient", "diagnostics", "inpatient"], emergency: "documented",
    openingHours: { emergency: "24_hours", routine: "unknown" }, phone: "011-26194690",
    sourceUrl: "https://vmmc-sjh.mohfw.gov.in/emergency-medicine",
    additionalSources: ["https://vmmc-sjh.mohfw.gov.in/contact-us", "https://vmmc-sjh.mohfw.gov.in/facilities-available", "https://vmmc-sjh.mohfw.gov.in/opd-schedule"],
    coordinateSource: "https://mapcarta.com/W454523330", verifiedOn: date, provenance: "published",
  },
  {
    id: "gtb", name: "Guru Teg Bahadur Hospital", type: "hospital",
    address: "Dilshad Garden, Delhi 110095", coordinates: { latitude: 28.6855, longitude: 77.30801 },
    services: ["emergency", "outpatient"], emergency: "documented",
    openingHours: { emergency: "24_hours", routine: "limited" }, phone: "011-22588383",
    sourceUrl: "https://gtbh.delhi.gov.in/gtbh/contact-us", additionalSources: ["https://health.delhi.gov.in/health/delhi-government-hospitals"],
    coordinateSource: "https://mapcarta.com/W479716409", verifiedOn: date, provenance: "published",
  },
  {
    id: "dsci", name: "Delhi State Cancer Institute (East)", type: "hospital",
    address: "Dilshad Garden, Delhi 110095", coordinates: { latitude: 28.68658, longitude: 77.30884 },
    services: ["cancer_care"], emergency: "unknown",
    openingHours: { emergency: "unknown", routine: "unknown" }, phone: "011-22135700",
    sourceUrl: "https://dsci.delhi.gov.in/", additionalSources: ["https://dsci.delhi.gov.in/dsci/contact-us"],
    coordinateSource: "https://mapcarta.com/W816798914", verifiedOn: date, provenance: "published",
  },
  {
    id: "esanjeevani", name: "eSanjeevani", type: "teleconsultation",
    address: "India · Online", coordinates: null, services: ["teleconsultation"],
    emergency: "unknown", openingHours: { emergency: "unknown", routine: "unknown" }, phone: null,
    sourceUrl: "https://www.pib.gov.in/PressReleaseIframePage.aspx?PRID=2319427&lang=2&reg=48",
    additionalSources: ["https://esanjeevani.mohfw.gov.in/", "https://www.cdac.gov.in/index.aspx?id=product_details&productId=eSanjeevaniNationalTelemedicineService"], coordinateSource: null,
    verifiedOn: "2026-12-21", provenance: "published",
  },
]);

export const officialResources = {
  emergency: { phone: "112", source: "https://www.mha.gov.in/index.php/nirbhayaerss-section", verifiedOn: date },
  mentalHealth: { phone: "14416", alternate: "1800-891-4416", source: "https://dghs.mohfw.gov.in/national-mental-health-programme.php", verifiedOn: date },
  teleconsultation: facilities.find((facility) => facility.id === "esanjeevani")!,
};

// Manual reference points are public hospital campus coordinates in the catalog.
export const manualLocations = {
  demo: demoCenter,
  southDelhi: { latitude: 28.56725, longitude: 77.20509 },
  shahdara: { latitude: 28.6855, longitude: 77.30801 },
  other: null,
} satisfies Record<string, Coordinates | null>;
