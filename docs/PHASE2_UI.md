# Phase 2 application and testing

This is the historical Phase 2 implementation record. The text and voice assistance behavior was expanded in [Phase 3](PHASE3_AI.md).

NABZ provides a fictional healthcare-product demonstration backed by the existing deterministic FastAPI engine. Phase 2 supplies the landing page, assessment and result routes, English and Hindi demonstration interfaces, theme preferences, and a judge dashboard. Phase 1 medical rules, arbitration, persistence and API contracts are preserved.

## Application routes

| Route | Behavior |
| --- | --- |
| `/` | Branding, start assessment, planned services, safety disclosure and existing live health check. |
| `/assessment` | Explicit fictional consent and age group, symptom input, editable confirmation, guided backend follow-up and corrections. |
| `/assessment/result` | Latest committed backend trace, urgency with text and icon, independent review state, source-linked rules, and demonstration next steps. |
| `/wellbeing` | Immediate-safety demonstration entry and explanation of future mental wellbeing screening. |
| `/facilities` | Future facility finder entry and accurate availability disclosure. |
| `/asha` | Upcoming ASHA workspace entry. |
| `/dashboard` | Real system readiness, server-provided fictional scenarios, actual replay results against existing independent labels and selected committed safety traces. |

The consent screen permits fictional information only. The page holds free text and the current fictional session in React memory. It converts exact English, Hindi and Hinglish symptom phrases into bounded known identifiers and requires explicit confirmation. Unrecognised or negated free text is represented as an uncertain unsupported identifier. The Next.js proxy sends only structured facts, never raw text. Browser storage contains language and theme preferences only. Refreshing clears the browser's ephemeral assessment state.

The client validates the backend response and checks the anonymous session ID and revision. Pending submissions are serialized and the exact structured request remains available for retry at the same revision. A failed or in-flight update prevents the previous result from appearing as current, even when navigating back to the result page. Stale revisions require a new explicitly fictional session. Corrections use the same session and preserve the backend's retained emergency/urgent safety floor.

The browser uses same-origin proxies. The backend URL stays server-side.

| Next.js route | Actual FastAPI route |
| --- | --- |
| `POST /api/triage/sessions` | `POST /api/v1/sessions` |
| `POST /api/triage/turn` | `POST /api/v1/triage/turn` |
| `GET /api/triage/health` | `GET /api/v1/health` |
| `GET /api/triage/scenarios` | `GET /api/v1/demo/scenarios` |
| `POST /api/triage/replay` | Server-owned fixture catalog, actual session creation and turn requests |
| `GET /api/health` | Original Phase 0 `GET /health` |

## Translation and accessibility

- `src/lib/i18n.ts` contains the reusable English and Hindi interface dictionaries. `symptom-catalog.ts` defines the guided labels, exact matching aliases, safety-question translations, urgency labels and reason-code translations.
- Hindi is an explicitly fictional demonstration interface. English question strings and corresponding Hindi versions were compared against the Phase 1 ontology, including qualifiers, time windows, severity, and explicit uncertainty. Automated browser tests check parity with every live backend question, and exercise a complete Hindi/Hinglish workflow.
- If a backend prompt changes, the UI supplies its original wording and flags the translation fallback. Source titles, descriptions and rule limitations retain original English text, marked with the corresponding language. Gujarati and Marathi can be added by extending the locale type and completing the dictionaries, alias review and parity tests before displaying a selector option.
- Keyboard navigation, labelled fields, native radio controls, status/alert announcements, progress indication, reduced-motion support, responsive layouts, touch controls, and light/dark contrast checks are included. Hindi uses a Devanagari-capable system font stack.
- Translation review here is an engineering and language mapping check. Independent clinical and native-language safety review for real-world use remains pending.

## Guidance and sources

The result page explains the experimental backend category and human-review state. The user-facing wording contains no medication, treatment or precise time-to-care instructions. No clinician-approved care pathway was supplied for Phase 2; the result explicitly identifies its general guidance as research demonstration content pending clinical and local pathway review.

For actual emergencies in India, the safety notice links to the Ministry of Home Affairs' Emergency Response Support System (ERSS), which identifies 112 as the national integrated emergency number. Source accessed 18 December 2026. [Government of India ERSS](https://www.mha.gov.in/emergency-response-support-system-erss). Phase 1's unreviewed NHS rule sources and limitations are displayed directly from the backend trace; see [TRIAGE_RULES.md](TRIAGE_RULES.md).

## Dashboard

The fictional evaluation panel starts without metrics. The dashboard requests the catalog and health endpoints, and on explicit action the Next.js server replays a selected case or the entire server-owned dataset through real FastAPI session and turn endpoints. The comparison uses the existing expected HTTP statuses, urgency, review state, conversation state, matched rule IDs, retained IDs and required review reasons. The dashboard presents observed outcomes and committed trace data. These are engineering checks on fictional inputs, with no clinical performance claims.

## Visual asset

The landing photo is a generated fictional illustration, stored at `apps/web/public/images/community-care.png`. It was produced with the built-in image generation tool, using this prompt:

> Use case: photorealistic-natural. Asset: landscape hero photograph for NABZ, a fictional healthcare research prototype for underserved communities in India. A fictional Indian female community health worker in a neat muted teal kurta, listening attentively to a fictional adult Indian woman in a neutral terracotta shawl in a bright, modest, clean community clinic; seated conversational interaction, natural eye contact, warm respectful demeanor. Calm daylight, authentic Indian setting without identifying features, pale neutral walls with very subtle cool blue and teal accents, high-end editorial photography, natural skin texture. Frame both subjects comfortably in a landscape 4:3 composition, centered, suitable for a responsive card crop. No clinical procedure or diagnosis, no real people, no branding, no logos, no signage, no text, no watermark.

The optimized Next.js image is served locally and labelled as fictional in the UI.

## Screenshot capture

Playwright runs the production frontend and an isolated local database/backend across the requested widths (360, 390, 768 and 1280 pixels). To capture actual landing, confirmation, follow-up, result and dashboard screenshots in `docs/screenshots/phase2/`, run from the repository root after the frontend build:

```powershell
$env:NABZ_PLAYWRIGHT_CHANNEL = 'chrome'
$env:NABZ_CAPTURE_SCREENSHOTS = '1'
npm.cmd run test:e2e
```

See [BUILD_STATUS.md](../BUILD_STATUS.md) for the executed tests, results and limitations.

## Screenshot index

The following images were captured by the final production-build Playwright run using the actual local API.

| Viewport | Landing | Confirmation | Follow-up | Result |
| --- | --- | --- | --- | --- |
| 360×800 | [Landing](screenshots/phase2/mobile-360-landing.png) | [Confirmation](screenshots/phase2/mobile-360-confirmation.png) | [Follow-up](screenshots/phase2/mobile-360-followup.png) | [Result](screenshots/phase2/mobile-360-self-care-result.png) |
| 390×844, Hindi dark workflow | [Landing](screenshots/phase2/mobile-390-landing.png) | [Confirmation](screenshots/phase2/mobile-390-confirmation.png) | [Follow-up](screenshots/phase2/mobile-390-followup.png) | [Result](screenshots/phase2/mobile-390-self-care-result.png) |
| 768×1024 | [Landing](screenshots/phase2/tablet-768-landing.png) | [Confirmation](screenshots/phase2/tablet-768-confirmation.png) | [Follow-up](screenshots/phase2/tablet-768-followup.png) | [Result](screenshots/phase2/tablet-768-self-care-result.png) |
| 1280×900 | [Landing](screenshots/phase2/desktop-1280-landing.png) | [Confirmation](screenshots/phase2/desktop-1280-confirmation.png) | [Follow-up](screenshots/phase2/desktop-1280-followup.png) | [Result](screenshots/phase2/desktop-1280-self-care-result.png) |

Additional captures: [desktop emergency escalation](screenshots/phase2/desktop-1280-emergency-result.png) and the live judge evaluation dashboard at [360px](screenshots/phase2/mobile-360-judge-dashboard.png), [390px](screenshots/phase2/mobile-390-judge-dashboard.png), [768px](screenshots/phase2/tablet-768-judge-dashboard.png), and [1280px](screenshots/phase2/desktop-1280-judge-dashboard.png).
