# Threat Model

**Methodology:** STRIDE + Privacy Threat Modeling aligned with Microsoft SDL and OWASP ASVS 5.0.
**Scope:** Digital Shield Phase 1 (Single-survivor case management & assisted reporting) and Phase 2 architectural boundaries (multi-tenant hash registry & partner integrations).

All controls listed below are **Planned** (not yet implemented, as this repository is in the Foundation Phase).

---

## Threat Summary Matrix

| ID | Threat | Impact | Likelihood | Residual Risk |
| --- | --- | --- | --- | --- |
| T-01 | Unauthorized access to victim cases | Critical | Medium | Low-Medium |
| T-02 | Malicious or fraudulent reporting | High | Medium | Medium |
| T-03 | Fingerprint registry enumeration | High | Medium | Low |
| T-04 | False-positive media matching | High | Medium | Medium |
| T-05 | Sensitive-data leakage through logs | Critical | Medium | Low |
| T-06 | Insider abuse | Critical | Low | Low-Medium |
| T-07 | Cross-user data exposure | Critical | Low | Low |
| T-08 | Compromised dependencies | Critical | Medium | Low-Medium |
| T-09 | Malicious media files | High | Medium | Low |
| T-10 | Account takeover | Critical | Medium | Low-Medium |
| T-11 | Unauthorized administrative access | Critical | Low | Low |
| T-12 | Denial-of-service attacks | Medium | Medium | Low-Medium |
| T-13 | Insecure backups | Critical | Low | Low |
| T-14 | Data retention failures | High | Medium | Low |
| T-15 | Consent withdrawal failures | Critical | Low | Low |

---

## Detailed Threat Analysis

### T-01: Unauthorized Access to Victim Cases
- **Threat Description:** An unauthenticated or unauthorized actor accesses another survivor's case metadata, incident URLs, notes, or reporting packets via broken object-level authorization (IDOR), weak session handling, or API misconfiguration.
- **Impact:** Critical — Severe survivor safety risk, re-victimization, stalking/doxxing exposure.
- **Likelihood:** Medium (common web/API vulnerability class if not systematically enforced).
- **Mitigation:**
  - Deny-by-default authorization middleware on every API route.
  - Non-guessable UUIDv4/UUIDv7 case identifiers combined with mandatory `owner_id == current_user.id` checks and PostgreSQL Row-Level Security (RLS).
  - Envelope encryption of sensitive case notes/URLs so raw DB reads without key access yield ciphertext.
- **Verification Approach:** Automated negative authorization tests (cross-user IDOR test suite on every endpoint), static analysis, and independent penetration testing prior to production.
- **Residual Risk:** Low-Medium (depends on endpoint device security if survivor's own device is compromised).

### T-02: Malicious or Fraudulent Reporting
- **Threat Description:** An abuser or bad-faith actor uses Digital Shield to generate fraudulent takedown packets or submit hashes of public/legitimate content (or someone else's content) to harass a target or poison a hash registry.
- **Impact:** High — Abuse of platform reputation, wrongful content suppression, legal liability.
- **Likelihood:** Medium.
- **Mitigation:**
  - Digital Shield does **not** automatically submit takedown requests; all packets are user-initiated and include clear attestation/consent records.
  - Phase 2 hash-sharing requires verified adult attestation, rate limits per account, and human/partner trust-and-safety review before any hash is propagated to external registries.
  - Maintain clear audit trail of attestation timestamps (without storing raw media).
- **Verification Approach:** Abuse-case testing of rate limits, attestation enforcement, and manual review gates in staging.
- **Residual Risk:** Medium (bad-faith users can still falsify self-attestations; mitigated by human-in-the-loop and partner verification).

### T-03: Fingerprint Registry Enumeration
- **Threat Description:** An attacker queries or probes a perceptual/cryptographic hash lookup endpoint to determine whether a specific image or victim's media is registered in Digital Shield (oracle attack).
- **Impact:** High — Confirms survivor identity/case existence and leaks sensitive hash presence.
- **Likelihood:** Medium (if public/unauthenticated lookup APIs are exposed).
- **Mitigation:**
  - **No public hash-lookup API.** Survivors only view hashes belonging to their own authenticated cases.
  - Phase 2 partner matching uses authenticated, mutually-TLS/signed, rate-limited batch or k-anonymity/blinded protocols with strict contract controls.
  - Uniform error responses and constant-time comparisons where applicable.
- **Verification Approach:** API surface audit confirming zero unauthenticated lookup routes; rate-limit and authorization fuzzing.
- **Residual Risk:** Low.

### T-04: False-Positive Media Matching
- **Threat Description:** Perceptual hashing (e.g., PDQ) produces a Hamming-distance match between an unrelated image and a registered hash, causing wrongful flagging or erroneous reporting guidance.
- **Impact:** High — Erroneous takedown claims, loss of partner trust, potential harm to unrelated users.
- **Likelihood:** Medium (perceptual hashes trade exactness for resilience).
- **Mitigation:**
  - Require conservative Hamming-distance thresholds validated empirically during Phase 1A spike, paired with quality/confidence scores (PDQ quality metric).
  - Require human-in-the-loop confirmation before any reporting action; never auto-submit takedowns on hash match alone.
- **Verification Approach:** Benchmark false-positive/false-negative rates on synthetic/public datasets (e.g., ImageNet/public-domain transformations) during Phase 1A.
- **Residual Risk:** Medium (inherent property of perceptual hashing; controlled via human review).

### T-05: Sensitive-Data Leakage Through Logs
- **Threat Description:** Case notes, reported URLs, survivor email/IP addresses, session tokens, or perceptual hashes are inadvertently written to application logs, error traces, crash reporters, or reverse-proxy access logs.
- **Impact:** Critical — Persistent plaintext exposure of survivor data outside encrypted DB boundaries.
- **Likelihood:** Medium (default framework logging often logs request bodies, headers, or stack locals).
- **Mitigation:**
  - Structured JSON logging with an explicit allowlist of safe fields (`timestamp`, `request_id`, `route_template`, `status_code`, `latency_ms`).
  - Disable request/response body logging, query-string logging, and verbose stack traces in production.
  - Strip or hash client IP addresses at the ingress/proxy layer where not strictly required for short-lived rate limiting.
  - Zero third-party analytics/telemetry SDKs on sensitive routes.
- **Verification Approach:** Automated log-scrubber tests injecting canary PII/hashes into test requests and asserting zero canary appearance in log sinks.
- **Residual Risk:** Low.

### T-06: Insider Abuse
- **Threat Description:** A developer, SRE, database administrator, or support operator accesses survivor case data, URLs, or hashes without authorization.
- **Impact:** Critical — Complete breach of survivor trust and safety.
- **Likelihood:** Low.
- **Mitigation:**
  - Zero raw media stored on servers by default.
  - Client-side encryption of sensitive case payloads (notes, URLs, saved hashes) under [ADR 0002](../decisions/0002-encryption-and-key-management.md), so operators cannot read case contents even with DB/KMS access.
  - No direct production DB access for routine operations; all admin actions require MFA, just-in-time elevation, and immutable audit logging.
  - Strict separation of duties between code authors, deployment approvers, and key custodians.
- **Verification Approach:** IAM policy audits, database role privilege checks, and quarterly access reviews.
- **Residual Risk:** Low-Medium (server-side metadata remains accessible if server-side KMS keys are used without client-only E2EE).

### T-07: Cross-User Data Exposure
- **Threat Description:** Cached SSR pages, shared in-memory caches, connection-pool session state (PostgreSQL RLS context bleed), or misconfigured CORS/CDN caching expose User A's case data to User B.
- **Impact:** Critical — Direct exposure of another survivor's case.
- **Likelihood:** Low.
- **Mitigation:**
  - Enforce `Cache-Control: no-store, private` on all authenticated API and web responses; disable CDN caching for dynamic/authenticated paths.
  - Reset PostgreSQL session variables (`SET LOCAL` inside explicit transactions) on every request so pooled connections never leak tenant context.
  - Strict CORS allowlist (exact origin, no wildcard with credentials).
- **Verification Approach:** Concurrent multi-user integration tests verifying cache headers and PostgreSQL RLS isolation under pooled connections.
- **Residual Risk:** Low.

### T-08: Compromised Dependencies
- **Threat Description:** Malicious or vulnerable npm (Next.js/TypeScript), PyPI (FastAPI), or C++/WASM (PDQ) packages execute arbitrary code or exfiltrate browser/server data.
- **Impact:** Critical — Supply-chain compromise of client-side hashing (exposing raw media) or backend API.
- **Likelihood:** Medium.
- **Mitigation:**
  - Minimize dependency count; prefer standard library and Web Crypto API over third-party crypto packages.
  - Lockfile pinning with cryptographic hashes (`package-lock.json`, `uv.lock` / `pip-tools` hashes).
  - Automated SCA, SBOM generation, and strict CSP (`connect-src 'self'`) in `apps/web` to block unauthorized outbound exfiltration from browser scripts/workers.
- **Verification Approach:** CI dependency scanning, lockfile integrity checks, and CSP violation monitoring.
- **Residual Risk:** Low-Medium.

### T-09: Malicious Media Files
- **Threat Description:** A user (or attacker) selects a crafted/malformed image or video file designed to exploit memory-corruption bugs in browser image decoders or the WASM PDQ module (e.g., heap overflow, infinite loop / zip-bomb decompression).
- **Impact:** High — Browser tab crash, local DoS, or sandboxed WASM memory corruption.
- **Likelihood:** Medium.
- **Mitigation:**
  - Process media exclusively inside an isolated Web Worker with strict file-size and pixel-dimension limits before decoding.
  - Rely on browser-native hardened image decoding (`createImageBitmap` / Canvas) to normalize pixels before passing raw RGBA/luminance buffers to WASM PDQ, avoiding C++ image-file parsers (`libjpeg`/`libpng`/`CImg`) inside WASM.
  - Enforce worker execution timeouts and terminate/recreate workers on error.
- **Verification Approach:** Fuzz testing the WASM PDQ entrypoint with malformed dimensions, zero-byte files, and oversized synthetic inputs.
- **Residual Risk:** Low.

### T-10: Account Takeover
- **Threat Description:** An attacker (potentially an abusive partner who knows the survivor's personal details) compromises the survivor's account via credential stuffing, phishing, SIM swapping, or password reset abuse.
- **Impact:** Critical — Attacker gains access to case records, deletes evidence, or tracks survivor reporting activity.
- **Likelihood:** Medium.
- **Mitigation:**
  - Phishing-resistant authentication: Passkeys (WebAuthn) as primary, TOTP/authenticator-app MFA required where passwords are used (never SMS-only MFA).
  - Argon2id password hashing if passwords are supported.
  - Short-lived `HttpOnly`, `Secure`, `SameSite=Lax/Strict` session cookies; re-authentication required for sensitive actions (exporting packets, withdrawing consent, deleting account).
  - Brute-force and credential-stuffing rate limiting.
- **Verification Approach:** Authentication security tests (session fixation, CSRF, brute-force lockout, MFA bypass checks) per OWASP ASVS 5.0.
- **Residual Risk:** Low-Medium (physical access to an unlocked survivor device remains an out-of-band risk; mitigated by quick-exit UI and short idle timeouts).

### T-11: Unauthorized Administrative Access
- **Threat Description:** An attacker or non-admin user accesses administrative endpoints, database consoles, or cloud control planes.
- **Impact:** Critical — Full platform compromise.
- **Likelihood:** Low.
- **Mitigation:**
  - Separate admin plane from survivor-facing public routes (or require distinct hardware-backed MFA + network/VPN/tailnet restriction).
  - Zero standing administrative privileges; all admin actions require explicit role verification and produce immutable audit logs.
- **Verification Approach:** RBAC boundary tests and infrastructure network-segmentation verification.
- **Residual Risk:** Low.

### T-12: Denial-of-Service Attacks
- **Threat Description:** Volumetric traffic floods or expensive API/DB queries exhaust backend compute, database connections, or rate-limit budgets, blocking survivors from accessing their cases or deleting data.
- **Impact:** Medium — Service unavailability during urgent survivor situations.
- **Likelihood:** Medium.
- **Mitigation:**
  - Keep heavy media hashing strictly client-side (zero server CPU spent on image decoding/hashing).
  - Edge WAF/CDN rate limiting, per-IP and per-account throttling, strict request body size limits, and bounded DB query timeouts.
- **Verification Approach:** Load testing and rate-limit verification in staging.
- **Residual Risk:** Low-Medium.

### T-13: Insecure Backups
- **Threat Description:** Database backups containing encrypted/unencrypted metadata or deleted user records are stored unencrypted, overly accessible, or retain deleted survivor data indefinitely.
- **Impact:** Critical — Delayed data breach or violation of deletion guarantees.
- **Likelihood:** Low.
- **Mitigation:**
  - Encrypt all backups at rest with separate backup encryption keys.
  - Restrict backup access to break-glass SRE roles only.
  - Pair client-side payload encryption and key destruction with bounded backup retention windows (<= 30 days) and a mandatory post-restore 35-day deletion tombstone reconciliation step.
- **Verification Approach:** Periodic backup restoration drills and cryptographic-erasure verification tests.
- **Residual Risk:** Low.

### T-14: Data Retention Failures
- **Threat Description:** Inactive cases, temporary reporting artifacts, or expired logs persist beyond stated retention limits due to missing cleanup jobs or orphaned foreign-key records.
- **Impact:** High — Unnecessary data exposure and privacy policy violation.
- **Likelihood:** Medium.
- **Mitigation:**
  - Explicit `expires_at` / retention metadata on all case and temporary records.
  - Automated, idempotent purge jobs with `ON DELETE CASCADE` integrity and alerting if purge jobs fail or lag.
- **Verification Approach:** Automated retention-expiry integration tests and purge-job monitoring alerts.
- **Residual Risk:** Low.

### T-15: Consent Withdrawal Failures
- **Threat Description:** A survivor withdraws consent for case storage or hash-registry participation, but derived hashes, metadata, or queued reporting items remain active or recoverable.
- **Impact:** Critical — Loss of survivor autonomy and privacy violation.
- **Likelihood:** Low.
- **Mitigation:**
  - Single-action, low-friction consent withdrawal and account/case deletion workflow.
  - Idempotent, durable deletion state machine (`REQUESTED` → `SESSIONS_REVOKED` → `DB_AND_WRAPPERS_PURGED` → `OP_KEYS_DESTROYED` → `COMPLETED` / `FAILED_RETRYABLE`) with retries, operational key-destruction verification, 35-day deletion tombstones, and best-effort active-tab key clearing.
  - Clear user confirmation of what was deleted locally vs. on Digital Shield servers (and honest notice that hashes already shared with external third parties—if ever enabled in Phase 2—require separate revocation propagation).
- **Verification Approach:** End-to-end deletion and consent-withdrawal verification tests asserting zero remaining records/keys in DB and invalidated sessions.
- **Residual Risk:** Low.
