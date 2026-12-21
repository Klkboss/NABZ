# Phase 5 facility discovery

NABZ remains a research prototype without clinical validation. This phase demonstrates location-aware directory browsing and an unreviewed ordering of facility records. The directory is deliberately small. Staff, capacity, entrances, suitability for a particular patient and current availability require confirmation by the relevant service.

## Directory and use

Open **Facilities** from the navigation or **Find healthcare facilities** from a committed assessment result. The existing validated result supplies the fictional urgency, provisional status and independent human-review flag in memory. A failed or pending result is visibly unverified. Previous urgent or emergency escalation remains the directory ordering floor while a turn is unverified. Direct navigation and query parameters cannot assign a triage category. The Phase 4 crisis hold gates this route along with other ordinary pages.

- **Fictional demonstration** is the default. Four imaginary hospital, CHC, PHC and clinic records use synthetic coordinates and capabilities. Leaflet plots their markers on a tile-free schematic. Their contact, source URL and verification date are null and no directions links are offered.
- **Published Delhi directory** contains three real hospital campus points researched on 2026-12-21. Manual selection offers New Delhi (Safdarjung campus reference) and Shahdara (GTB campus reference). The outside-coverage option returns an empty local search with nationwide resources still visible.
- Optional device location is available in published mode. A separate consent checkbox and button initiate one browser request, with a ten-second position timeout. Permission denial, unavailable geolocation, invalid coordinates and timeout show visible errors and permit manual selection. The clear button, manual selection, mode change and page exit discard the device point and invalidate outstanding callbacks.
- Search results remain available in a complete list. Real facilities have destination-only external directions links to Google Maps. Its own website may request location independently. Confirm the correct hospital entrance and use professional assistance when needed.

The structured, versioned facility database is the validated catalog at `apps/web/src/lib/facilities/catalog.ts`. Every record has an ID, name, facility type, address, nullable geographic point, services, general emergency capability, separate emergency/routine published-hour status, contact, source URL, supplementary source URLs, coordinate source, source review date and provenance. Teleconsultation has no physical point or distance. The catalog is bundled for deterministic availability without a database server or a live search API. It can be extended with additional independently reviewed public records.

## Ranking and safety

The pure ranking function in `ranking.ts` validates coordinates, computes Haversine distances (mean radius 6,371 km), and includes physical records in the active directory within 30 km of the search point. Manual distances are estimates from the named public campus reference. Device-based distances use coordinates rounded to two decimal places, so their accuracy is limited. Distances do not describe road routes, travel times or service catchment areas.

| Fictional assessment context | Directory matching basis |
| --- | --- |
| Emergency or urgent | Documented general emergency capability, then uncertain capability, then known mismatch |
| Soon, self-care, human review or no verified category | Documented general outpatient services first, unconfirmed capability afterward |

Within each capability group, the relevant published hours order records (24-hour service, limited hours, unknown, not applicable), then distance and ID break ties. Published schedules are separate from real-time opening or capacity. Hours specific to emergency services do not establish routine opening hours. Unknown data stays unknown. Fictional availability is visibly simulated. National remote services are displayed separately from local proximity rankings.

The results are directory entries, with explicit uncertainty or mismatch labels. The ranking has no authority over urgency, human review or clinical suitability. Emergency information appears immediately above location and map controls, and remains available if either fails. Clinical and clinical-language review and coverage assessment are prerequisites for any patient-facing use.

## Source record

All records below were checked against public web sources on 2026-12-21. For real facilities, the coordinate source establishes an approximate public campus point. The separate official facility source establishes published capability or contact information. Source review dates indicate when the pages were consulted. They do not establish on-site inspection, live opening, contact reachability or acceptance of patients. No calls or external consultations were made.

| Record | Verified published information | Coordinate provenance |
| --- | --- | --- |
| VMMC & Safdarjung Hospital | General emergency care round the clock, outpatient, inpatient and diagnostics. Emergency officer contact 011-26194690. Routine hours are unknown in this catalog because schedules vary by department. [Emergency department](https://vmmc-sjh.mohfw.gov.in/emergency-medicine), [facilities](https://vmmc-sjh.mohfw.gov.in/facilities-available), [contact](https://vmmc-sjh.mohfw.gov.in/contact-us), [OPD schedule](https://vmmc-sjh.mohfw.gov.in/opd-schedule) | 28.56725, 77.20509. [OSM-derived campus record](https://mapcarta.com/W454523330), [OSM way 454523330](https://www.openstreetmap.org/way/454523330) |
| Guru Teg Bahadur Hospital | Dilshad Garden, Delhi 110095. Emergency 24 hours, OPD published as 9 a.m.–1 p.m. without a complete day-by-day schedule, casualty contact 011-22588383. [Official hospital contact and hours](https://gtbh.delhi.gov.in/gtbh/contact-us), [Delhi government hospital list](https://health.delhi.gov.in/health/delhi-government-hospitals) | 28.68550, 77.30801. [OSM-derived campus record](https://mapcarta.com/W479716409), [OSM way 479716409](https://www.openstreetmap.org/way/479716409) |
| Delhi State Cancer Institute (East) | Cancer care, Dilshad Garden, 110095, contact 011-22135700. General emergency capability and hours remain unknown in this catalog. [Official institute](https://dsci.delhi.gov.in/), [contact](https://dsci.delhi.gov.in/dsci/contact-us) | 28.68658, 77.30884. [OSM-derived campus record](https://mapcarta.com/W816798914), [OSM way 816798914](https://www.openstreetmap.org/way/816798914) |

The national resource panel is independent of search. The emergency number 112 is fixed from the Ministry of Home Affairs. Tele MANAS provides mental health support at 14416 and 1800-891-4416, with all-day access described by the Directorate General of Health Services. The eSanjeevani national telemedicine platform offers remote outpatient consultations. Its official portal is the contact channel in the catalog. Current outpatient hours and availability vary and emergency use is outside the module's matching scope.

- [Ministry of Home Affairs ERSS](https://www.mha.gov.in/index.php/nirbhayaerss-section)
- [DGHS National Mental Health Programme](https://dghs.mohfw.gov.in/national-mental-health-programme.php)
- [Tele MANAS portal](https://telemanas.mohfw.gov.in/)
- [C-DAC eSanjeevani product description](https://www.cdac.gov.in/index.aspx?id=product_details&productId=eSanjeevaniNationalTelemedicineService)
- [eSanjeevani official portal](https://esanjeevani.mohfw.gov.in/)

## Maps and provider policy

Leaflet 1.9.4 is a locked npm dependency. It is imported when the map component mounts. The fictional schematic uses only bundled markers. A user must explicitly load the online map in published mode after seeing the network disclosure. Online tiles come directly from the standard HTTPS OSM tile endpoint, with on-map attribution, a link to report map issues, standard browser User-Agent, an origin Referer, and normal HTTP caching. Tiles are requested for the visible map only. Offline demonstration uses the schematic and list. No tile scraping, prefetch, caching proxy, offline tile download or external geocoding is implemented. Tile errors, map initialization failures and ten-second load timeouts stop the map and present an immediate list-based fallback.

The three public campus coordinate records are derived from OpenStreetMap via their linked Mapcarta pages. The OSM-derived coordinate data is available under ODbL with attribution to OpenStreetMap contributors. Published hospital facts and original fictional fixtures have their own provenance. A production or high-traffic deployment would require a suitable tile service and a renewed policy review.

- [Leaflet 1.9.4 reference](https://leafletjs.com/reference-1.9.4.html)
- [OSMF standard tile policy](https://operations.osmfoundation.org/policies/tiles/)
- [OpenStreetMap attribution and ODbL](https://www.openstreetmap.org/copyright)
- [Google Maps directions URL specification](https://developers.google.com/maps/documentation/urls/get-started)

## Location and privacy boundaries

Location is used solely for local distance estimates and the approximate map position. Raw coordinates arrive transiently through browser geolocation and are validated and rounded to two decimal places before entering React state. The feature has no facility API, geocoding API, telemetry or persistent location store. No location is associated with assessment identifiers, symptom data, screening answers, logs or audit events. Manual selection uses public reference coordinates. Device location and consent are page-local and can be cleared. Online tile requests can reveal an approximate viewed area and network metadata to the provider only after the user enables the online map. External source and direction links are deliberate actions with no NABZ location origin or triage facts embedded.

The list and tile-free fictional map work after the application assets load locally, including with the API or internet unavailable. Complete offline installation and synchronized datasets remain future work.

## Verification

The full local verification passed 119 backend tests and 104 browser test executions across four viewport widths, including 24 Phase 5 executions. Automated tests used synthetic browser geolocation results and intercepted tile responses, with real local application services and real backend assessment responses. Source-reviewed real facility information and provider-contract checks remain distinct from live tile availability, contact reachability and clinical validation. See the detailed commands and outcomes in [BUILD_STATUS.md](../BUILD_STATUS.md).

## Phase 8 re-verification

On 2026-12-21 the source links for Safdarjung emergency services and contacts, GTB contact and hours, DSCI contact and the official national support programmes were reopened as a provenance spot-check. The earlier C-DAC reference and teleconsultation portal could not be opened with the research tool, so the catalog now includes the accessible [MoHFW/PIB description of eSanjeevani](https://www.pib.gov.in/PressReleaseIframePage.aspx?PRID=2319427&lang=2&reg=48), preserving the portal and earlier reference. Published unknown capabilities stay unknown. Contact reachability, actual service availability, coordinate revalidation and live tile service were not tested in this check.
