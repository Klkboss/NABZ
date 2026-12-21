# Phase 7 ASHA workspace

NABZ remains a research prototype without clinical validation. This is an entirely fictional community health worker demonstration, intended for a single local browser workspace. The supervisor overview aggregates that workspace's actual records and queue. It does not connect to a human supervisor, health system or patient database.

## Operation and offline boundaries

Run the ordinary local setup and start commands, open /asha in a Chromium-based browser over loopback, and wait for “Offline shell ready”. Use the browser installation control when available. Initial installation and shell updates require the local production web server. start.bat builds and starts it; manual development mode does not provide a production offline shell. The installed app launches /asha.

| Feature | Offline after initial shell installation |
| --- | --- |
| ASHA dashboard, search, filters, counts, pending assessments and history | Yes |
| Fixed fictional scenarios, fact confirmation, review state and referral tracking | Yes |
| Referral PDF download and opaque QR generation | Yes |
| IndexedDB persistence and offline reload | Yes, with browser storage enabled |
| Batch synchronization and deletion confirmation on the server | Requires access to the local API and browser consent |
| Patient assessment and judge evaluation | Validated decisions and live replay require the local API. Their routes are outside the ASHA precached navigation shell. |
| Wellbeing | Once loaded, the fictional questionnaires, scoring and crisis support are browser-only. A fresh route load requires the web server. |
| Facility discovery | Once loaded, the bundled catalog, list and fictional map can operate locally. A fresh route load requires the web server; online tiles and external directions require network access. |
| Assistance and speech | Deterministic extraction requires the local API. Gemini and Sarvam require internet access and explicit provider consent; Ollama requires its configured local service. Installed device voices and labeled simulated samples retain their existing local behavior. |
| External source links | Require internet access to open. |

The service worker caches only public application documents and build assets, never API responses or encounter data. A new shell activates after older controlled tabs close, preventing old pages from losing their matching assets during an update. Direct offline navigation outside the ASHA route shows an offline page with a link back to ASHA. The existing root crisis gate still applies. Pending eligible operations retry on network recovery and every eight seconds while the ASHA page is open, connectivity is reported and transfer consent remains active; it does not run a background upload when the app is closed. The Phase 8 indicator shows Checking connectivity until the browser reports its network state. Browser connectivity is advisory, and actual sync success requires a validated API response. Offline tests reapply incognito browser network emulation after cached navigation, and a separate persistent-profile test stops the actual web server before restart.

## Scenario and safety scope

The bundled catalog is generated from the Phase 1 engine and its existing fictional fixture turns, with version and full validated decision trace. Phase 7 supports four fixed scenarios (emergency breathing, urgent breathlessness, worsening nasal symptoms, incomplete information). There is no arbitrary symptom input. Missing facts remain unknown. Confirmation records the exact scenario; referral completion changes only the demonstrated referral state. The existing deterministic emergency and urgent signals and independent review remain visible regardless of synchronization. Unsupported catalog versions require review and cannot produce a new assessment. The PDF is an English fictional referral artifact containing the exact confirmed facts, rule IDs, sources and non-diagnostic disclosure. Its QR code contains only a URN UUID encounter reference.

## Privacy and synchronization

The IndexedDB workspace stores a random 256-bit bearer capability, synthetic encounter UUID, timestamp, fixed scenario ID, rule and catalog metadata, referral state, and exact pending operation snapshots. There are no names, addresses, medical records or arbitrary text fields. Only the browser profile holding the capability can update its server records; it is a local anonymous capability, not a real worker identity, role or authentication system. The API stores the capability hash and synthetic snapshots in a separate table, never in the Phase 1 audit chain. Use loopback only. Browser profile access grants access to local state. Clearing browser site data loses the capability and unsynced data; pending server deletion must be completed first. A production system would require identity, role controls, encryption, transport security, access review and retention controls.

Each operation has a unique UUID idempotency key and a monotonic encounter revision. A retry sends the same snapshot. Server synchronization accepts an exact current replay, detects stale or conflicting revisions and rejects a different workspace's update. Concurrent updates use a conditional database update. Batches contain at most 25 operations; per-encounter commits allow safe retry after partial failure. Conflict state is visible and local discard is explicit. The app never replaces server conflicts silently.

Deletion removes draft records and never-attempted uploads locally. After an attempted upload, the browser retains the queued operations necessary to delete the server copy after recovery, then removes the local record on acknowledgement. The server erases the snapshot and retains only a minimal UUID, owner digest, revision, operation ID and payload fingerprint tombstone to prevent replay resurrection. There is no automatic tombstone expiration in this demonstration. Downloaded PDFs are controlled separately by the user.

Clinical, clinical-language, safeguarding and deployment review remain pending. The optional FHIR export is outside this implementation.

## Reproducing PWA validation

From the repository root, run npm run build and node scripts/test-asha-pwa.mjs with installed Chrome. The check uses its own loopback port 3002 and disposable profile; it installs and uninstalls the PWA, closes the browser and stops the web server before testing the cached restart, offline fallback and deletion. The ordinary Playwright ASHA test covers the four configured desktop and mobile viewports using the real local API, including independent QR decoding and synchronization recovery. See BUILD_STATUS.md for observed outcomes.
