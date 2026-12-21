# NABZ Phase 1 API

Run `start.bat` and open the local [interactive OpenAPI documentation](http://127.0.0.1:8000/docs). The original Phase 0 health endpoint and landing-page proxy remain available.

**Fictional research demonstrations only. NABZ has no clinical validation.** Every session must explicitly declare `simulated: true`. There are no patient-facing clinical instructions, real patient inputs, external providers, or diagnosis outputs in Phase 1.

## Endpoints

| Method and path | Description |
| --- | --- |
| `POST /api/v1/sessions` | Starts an anonymous process-local fictional session. Returns HTTP 201, a UUID, initial revision 0, rules version and disclaimer. |
| `POST /api/v1/triage/turn` | Applies structured answers or explicit corrections, evaluates rules and eligible signals, appends an audit event, and returns the decision trace. |
| `GET /api/v1/health` | Verifies both migrated database tables and reports the rules version. HTTP 200 ready or 503 degraded. |
| `GET /api/v1/demo/scenarios` | Returns the versioned fictional fixture catalog, independently specified engineering expectations and replayable requests. |
| `GET /health` | Existing Phase 0 compatibility health endpoint. |

All input and output schemas are defined using Pydantic and documented in OpenAPI. Requests accept exact field types and reject extra fields. Validation failures return a generic 422 response without echoing submitted text.

## Session creation

```json
{
  "simulated": true,
  "age_group": "adult_18_64"
}
```

Age groups are `unknown`, `child`, `adult_18_64` and `older_adult`. The optional boolean `simulate_provider_outage` deterministically marks both future provider signals unavailable, without contacting any service.

Sessions exist in memory in a single API process with a limit of 1,000 sessions and 128 structured facts per session. A process restart clears the session state; persisted audit metadata remains.

## Turn request

Use the returned session ID and expected revision. Each successful turn increases the revision by one. A stale or duplicated request receives 409 and creates no extra audit event.

```json
{
  "session_id": "00000000-0000-4000-8000-000000000000",
  "expected_revision": 0,
  "updates": [
    {
      "symptom_id": "severe_breathing_difficulty",
      "answer": "yes"
    }
  ]
}
```

The UUID above is an illustrative placeholder. Start a session to obtain an actual ID.

Each update has:

| Field | Allowed values |
| --- | --- |
| `symptom_id` | Lowercase identifier, up to 64 characters. Syntactically valid unrecognised identifiers trigger human review. |
| `answer` | `yes`, `no`, `unsure`, mapped to present, absent and uncertain. |
| `action` | `answer` (default) or `correct`. A conflicting ordinary answer preserves positive safety evidence. |
| `duration_hours` | Optional integer 0–87,600 or `unsure`, available for a present fact. |
| `severity` | Optional `mild`, `moderate`, `severe` or `unsure`, available for a present fact. |
| `associated_symptoms` | Optional list of up to 16 distinct associated identifiers for a present fact. Association does not establish presence. |

An unanswered symptom has no recorded state. An explicit unsure answer records uncertainty. For duration or severity follow-up, send the same symptom identifier and `answer: "yes"` with the requested detail. The engine merges new details without deleting earlier details. Use `action: "correct"` to replace a recorded fact. A change to a known age group requires the explicit `correct_age_group: true` field together with `age_group`. Conflicting information and corrections of prior danger signs remain visible.

Empty updates are allowed to request the initial follow-up. The engine returns the highest-priority relevant unanswered question. When the question is answered unsure, human review remains available without requiring that the same question be repeated.

## Decision response

The response includes session revision, conversation state, `next_question` (nullable), `decision` and the committed `audit_hash`. The trace records:

- Confirmed reported facts, uncertain facts, conflicting facts, and unanswered questions.
- Rule version, applicable IDs, current and retained rule matches, exact matching conditions and source metadata.
- Future ML/LLM availability, eligibility and proposed urgency.
- Deterministic urgency, prior retained safety floor, final urgency, review requirement and structured reason codes.

`final_urgency` is one of EMERGENCY, URGENT, SOON, SELF_CARE, or JSON `null` when the engine abstains. The separate `human_review_required` flag can accompany any escalation or abstention. The most cautious eligible escalation wins. A provider is never eligible to independently authorize SELF_CARE. Incomplete or unsupported low-risk presentations require review.

Conversation states are `AWAITING_ANSWER`, `HUMAN_REVIEW`, `ESCALATED` and `COMPLETE`. Emergency or urgent results have no next question, so the response never conditions the escalation on more answers. Unanswered questions remain in the trace for inspection.

## PowerShell fictional replay

```powershell
$base = 'http://127.0.0.1:8000/api/v1'
$catalog = Invoke-RestMethod "$base/demo/scenarios"
$case = $catalog.scenarios | Where-Object scenario_id -eq 'emergency-breathing'
$session = Invoke-RestMethod "$base/sessions" -Method Post -ContentType 'application/json' -Body ($case.session | ConvertTo-Json -Depth 10)
$request = @{
  session_id = $session.session_id
  expected_revision = $session.revision
  updates = $case.turns[0].request.updates
}
$result = Invoke-RestMethod "$base/triage/turn" -Method Post -ContentType 'application/json' -Body ($request | ConvertTo-Json -Depth 10)
$result | ConvertTo-Json -Depth 20
```

## Errors

| Status | Meaning |
| --- | --- |
| 404 | Session ID is unknown to the current process. |
| 409 | Expected revision differs from current session revision. |
| 422 | Request/schema validation or structured fact limit failure. |
| 503 | Session capacity, database readiness or audit persistence failure. A failed decision has no committed revision and requires human review; retry the same revision only after the service is restored. |

## Audit verification

From `apps/api`:

```sh
uv run --locked alembic upgrade head
uv run --locked python -m nabz.triage.audit
uv run --locked python -m nabz.triage.audit --expected-head <independently-retained-hash>
```

The verifier reports the number of checked events, head hash and integrity errors and exits nonzero on failure. Each entry contains a sequence number, anonymous session ID, UTC timestamp, rule version, decision category, sorted rule IDs and SHA-256 links. It stores no symptom data or raw conversation content. Ordinary service writes are insert-only. A valid chain establishes internal consistency; an attacker with full database write access could recompute a whole chain or truncate a consistent suffix. Independently retaining a trusted head hash improves detection of such changes. An external authenticated anchor, access control and backup policy remain future work.

## Phase 3 assistance API

These endpoints provide proposals and speech for fictional cases. They never commit a triage turn, calculate urgency, or write session/audit records. API keys remain server-side. All POST bodies require the literal Boolean `simulated: true`. Pydantic rejects extra fields and invalid types. The Next.js application exposes the corresponding fixed `/api/assist/status`, `/extract`, `/demo`, `/transcribe` and `/speech` routes.

| Method and backend path | Input and result |
| --- | --- |
| `GET /api/v1/ai/status` | Provider selections and configuration availability, with no keys or private settings. Configured status is not a connectivity probe. |
| `POST /api/v1/ai/extract` | `{ "simulated": true, "text": "mild runny nose for 2 days, no fever", "language": "en", "cloud_consent": false }`. Text 1–500 characters, nonblank. Language `auto`, `en`, `hi`, `hinglish`. |
| `POST /api/v1/ai/transcribe/demo` | `{ "simulated": true, "language": "hi" }`. Fixed fictional sample with `mode: "simulated"` and `provider: "demo"`, independent of audio. |
| `POST /api/v1/ai/transcribe` | `{ "simulated": true, "language": "hinglish", "cloud_consent": true, "mime_type": "audio/wav", "duration_ms": 1000, "audio_base64": "..." }`. PCM WAV, at most 30,000 ms and 2 MiB decoded, checked against WAV header/frame data. Browser caps capture at 25 seconds. |
| `POST /api/v1/ai/speech` | `{ "simulated": true, "template_id": "guidanceEmergency", "language": "hi", "cloud_consent": false }`. `en` or `hi` only. Unknown IDs and arbitrary text rejected. |

Extraction returns `provider`, `mode` (`deterministic`, `live`, `fallback`), nullable `failure`, up to 16 `observations`, up to 16 `unmapped` source spans, `missing_information`, `requires_review`, and `requires_confirmation: true`. Each observation includes `symptom_id`, `state` (present/absent/uncertain), nullable `duration_hours` and `severity`, `associated_symptoms`, `evidence` (`start`, `end`, `text`), and `origin`. Offsets are zero-based Unicode code points with exclusive end. Missing/uncertain details remain explicit. Candidate provider details must agree with independently grounded facts; model-only paraphrases become uncertain suggestions. Confirmation converts states to `yes`/`no`/`unsure` and sends only structured updates to the existing triage API. The UI includes `unmapped_symptom: unsure` when review is required.

Transcription returns `mode` (`live`, `simulated`, `unavailable`), `provider` (`sarvam`, `demo`), nullable `transcript`, and nullable `failure`. Unavailable transcription has no text. The synthesis response has `mode` (`live`, `device`), `provider` (`sarvam`, `browser`), the exact allowlisted `text`, nullable `audio_base64`, and nullable `failure`. Device mode supplies text for a local browser voice when installed. Template IDs are versioned in `apps/api/nabz/assist/catalog.v1.json` and include `<symptom_id>:answer`, `age_group`, `runny_nose:duration_hours`, `runny_nose:severity`, five navigation introductions and five result guidance templates.

Provider failures are sanitized enumerations (`not_configured`, `consent_required`, `authentication`, `rate_limited`, `timeout`, `unavailable`, `invalid_output`, `unsafe_input`, `invalid_audio`). They return explicit fallback/unavailable response modes with HTTP 200. Invalid schemas or template IDs return HTTP 422; oversized audio bodies return HTTP 413; a failed proxy returns HTTP 503. Responses use no-store caching. See [Phase 3 notes](PHASE3_AI.md) for official provider documentation, implementation details and evidence.

## Phase 4 wellbeing boundary

There is no wellbeing network API. The typed, runtime-validated browser state machine accepts consented instrument/language selection, ordinal answers 0–3 or null, previous, pause and explicit deletion events. Unknown fields and invalid types are rejected. Only the browser calculates completed questionnaire totals, and the crisis hold is evaluated before scoring or advancement. Neither answers nor the crisis flag are transmitted through any existing API. The root shell pauses normal UI workflows while the hold is active. See [Phase 4 wellbeing notes](PHASE4_WELLBEING.md).

## Phase 6 judge research API

`GET /api/v1/research/report` returns the validated static evaluation report (nullable when unavailable) and active native research provider status with fictional sample descriptors. The browser proxy is `GET /api/research/report`. An unavailable report visibly yields NOT EVALUATED.

`POST /api/v1/research/sample` accepts only `{"simulated": true, "sample_id": "..."}` for a server-owned fictional example. The browser proxy is `POST /api/research/sample`. The validated response contains experimental ranked pathologies and probabilities only when the local artifact is verified, features supported and confidence sufficient. Other inputs yield a structured abstention with reason. Invalid request shapes return HTTP 422 and responses are uncached. Sample requests contain no raw text, audio, artifact paths or direct urgency signals. The patient triage engine does not install the differential research adapter. See [model card](MODEL_CARD.md).

## Phase 7 batch synchronization

POST /api/v1/asha/sync accepts a bounded batch of 1–25 fictional encounter operation snapshots. The Authorization header carries a random browser workspace bearer capability. The same-origin /api/asha/sync proxy validates the request and response. Each snapshot contains encounter_id, operation_id, revision, simulated=true, created_at (UTC milliseconds), catalog_version, rule_version, scenario_id and referral (pending, completed or deleted). Only the server catalog's supported scenario and version combinations are accepted for live snapshots. A response contains results with encounter_id, operation_id and status (synced, conflict or unsupported). HTTP 401 indicates a missing or malformed capability, 422 invalid input, and 503 a service failure. Retry the exact queued snapshot after failure. A conflict preserves the committed server record. This local fictional capability scheme provides workspace isolation and is pending production authentication and authorization review.

## Phase 8 compatibility and guard outcomes

Legacy GET /health retains its Phase 0 metadata-table readiness semantics. GET /api/v1/health checks the metadata, audit and ASHA tables and is used for deployment readiness. POSTs may return 403 for a disallowed browser origin or local host, 413 for an oversized body, or 429 with Retry-After for the local process request budget. Client errors remain explicit and do not authorize a low-urgency decision. An inactive fictional assessment expires after one hour; a subsequent request receives 404 and requires a new fictional session. Active-session safety floors and the independent review flag remain unchanged. Research sample requests require literal boolean fictional consent and an allowlisted sample identifier.

The local per-process, rolling one-minute POST budgets are 300 session creations, 600 triage turns, 180 deterministic extraction requests (30 configured Gemini requests), 120 demo transcriptions, 30 audio transcriptions, 120 speech requests (30 configured Sarvam requests), 120 ASHA batches, and 120 research samples. Other POSTs share a 120-request budget. General structured backend payloads are capped at 32 KiB, extraction at 8 KiB, ASHA at 24,000 bytes, and streamed audio at its existing base64 ceiling plus JSON overhead. The web proxy uses corresponding route-specific byte ceilings. The backend returns Retry-After on a 429 response; the proxy preserves the safe error status. These are single-process local engineering limits shared by callers, not per-user production quotas.
