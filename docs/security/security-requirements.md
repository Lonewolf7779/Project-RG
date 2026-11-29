# Security Requirements

This specification translates Digital Shield's threat model into concrete, testable security controls. Controls are mapped to **OWASP ASVS 5.0** (targeting Level 2 baseline, with Level 3 rigor for authentication, access control, cryptography, and data protection), **Microsoft SDL**, and **NIST SSDF**.

> **Implementation Status:** All runtime controls below are **`PROPOSED`** (`TASK 001C` foundation phase). See [Control Verification Matrix](control-verification-matrix.md) for verification methods and required evidence. No compliance or certification is claimed without independent verification.

---

## 1. Authentication & Session Management (ASVS 5.0 Chapters V6 / V7)

See [Authentication, Account Recovery & Compromised Device Strategy](authentication-and-recovery.md) for the full survivor-sensitive threat analysis.

- **SR-AUTH-01 (Phishing-Resistant Auth):** Primary authentication must support Passkeys (WebAuthn/FIDO2) with `userVerification: "required"`. If password authentication is offered as a fallback, passwords must be hashed with Argon2id and paired with mandatory TOTP/WebAuthn MFA (never SMS-only MFA).
- **SR-AUTH-02 (Session Security):** Sessions must use cryptographically random, opaque tokens stored in `HttpOnly`, `Secure`, `SameSite=Strict` cookies. Idle timeout <= 30 minutes; absolute lifetime <= 12 hours; no persistent "Remember me" tokens.
- **SR-AUTH-03 (Step-Up Re-Authentication & Recovery Safety):** Exporting reporting packets, withdrawing consent, or deleting an account must require recent authentication (<= 5 minutes). Account recovery uses an Offline Recovery Key (never email-only reset) with strict rate limiting and uniform non-enumerating responses.
- **SR-AUTH-04 (Brute-Force Protection & Notification Privacy):** Apply per-IP and per-account rate limiting and progressive backoff on login, MFA, and recovery endpoints. Send zero unsolicited emails/push notifications mentioning Digital Shield or NCII by default.

## 2. Access Control & Tenant Isolation (ASVS 5.0 Chapter V8)

- **SR-AC-01 (Deny by Default):** Every API endpoint (except explicit `/health` and auth initiation routes) must require a valid authenticated session and enforce explicit ownership checks (`case.owner_id == current_user.id`).
- **SR-AC-02 (Defense-in-Depth DB Isolation):** PostgreSQL must enforce Row-Level Security (RLS) policies scoped to the authenticated user/tenant ID inside explicit transactions (`SET LOCAL`), preventing cross-user exposure even if an application query omits a `WHERE` clause.
- **SR-AC-03 (No Public Hash Enumeration):** Perceptual and cryptographic hashes are strictly private to the owning case in Phase 1. No unauthenticated or cross-user hash lookup endpoints may exist.

## 3. Client-Side Media & Browser Security (ASVS 5.0 Chapters V3 / V4)

See [Privacy-Sensitive Browser Behavior Analysis](browser-privacy-analysis.md) for risks Digital Shield can mitigate vs. endpoint risks it cannot fully control.

- **SR-WEB-01 (Zero Raw Media Upload):** `apps/web` must process selected media strictly inside a browser Web Worker. Raw image/video bytes must never be transmitted in API payloads.
- **SR-WEB-02 (Hardened Media Decoding):** Decode user-selected images using browser-native APIs (`createImageBitmap` / Canvas) with strict file-size and dimension caps before passing raw pixel buffers to the WASM PDQ module. Zero out buffers after hashing.
- **SR-WEB-03 (Strict Security Headers & Storage Hygiene):**
  - `Content-Security-Policy` blocking inline scripts, `eval` (`'wasm-unsafe-eval'` only if required by WASM PDQ and verified in Phase 1A), `object-src 'none'`, `frame-ancestors 'none'`, and restricting `connect-src 'self'`.
  - `Cache-Control: no-store, private, max-age=0` on all authenticated pages and API responses; no offline caching Service Worker for authenticated routes.
  - `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, and `Permissions-Policy` disabling unused browser sensors.
  - Never persist plaintext case payloads or Case DEKs in `localStorage`, `sessionStorage`, or `IndexedDB`; zero third-party scripts/analytics.
- **SR-WEB-04 (Quick-Exit Safety Control):** Provide a keyboard-accessible (`Esc`) and visible "Quick Exit" control that zeros in-memory keys/UI state, clears temporary browser storage, fires a best-effort keepalive logout, and replaces the current browser history entry (`window.location.replace`), while clearly disclosing that it cannot erase full browser history, OS traces, or extension access.

## 4. Cryptography & Key Management (ASVS 5.0 Chapter V11)

Per [ADR 0002](../decisions/0002-encryption-and-key-management.md), Digital Shield adopts **Option C (Carefully Scoped Hybrid Architecture)**:

- **SR-CRYPTO-01 (Transport Security):** Enforce TLS 1.2+ (prefer TLS 1.3) for all client-to-server and server-to-database connections.
- **SR-CRYPTO-02 (Key Generation & Wrapping):** Generate 256-bit `Case DEK`s strictly in browser memory via Web Crypto; wrap them client-side via WebAuthn PRF (when supported), Encryption Passphrase fallback (when PRF is unsupported), and Offline Recovery Secret; store only ciphertext and wrapped DEK envelopes in PostgreSQL. Server KMS manages operational secrets only.
- **SR-DEL-01 (Reliable Layered Deletion):** Case deletion (`REQUESTED` → `DB_AND_WRAPPERS_PURGED` → `COMPLETED`) and account deletion (`REQUESTED` → `SESSIONS_REVOKED` → `DB_AND_WRAPPERS_PURGED` → `OP_KEYS_DESTROYED` → `COMPLETED`) execute via an idempotent, durable state machine. Individual case deletion never revokes active sessions or destroys shared server operational KMS keys. Deletion separates DB/wrapper purge, best-effort active-tab key clearing, per-account KMS key verification, 35-day deletion tombstones for backup restores, and truthful user-visible completion states (see [Consent & Deletion](../privacy/consent-and-deletion.md)).

## 5. Minor-Safety Gate

- **SR-MINOR-01 (Mandatory Pre-Hashing Eligibility Gate):** An 18+ eligibility and minor-safety notice must be presented and confirmed *before* any media picker or client-side hashing component is rendered or enabled. Any indication of imagery depicting someone under 18 triggers an immediate hard stop (zero hashing, zero storage) and safe referral to NCMEC Take It Down / CyberTipline / IWF / local authorities.

## 6. Input Validation, Logging & Error Handling (ASVS 5.0 Chapters V2 / V16)

- **SR-VAL-01 (Strict Schema Validation):** All FastAPI endpoints must validate inputs via strict Pydantic models (`extra="forbid"`), bounded string lengths, and URL scheme allowlists (`https://`, `http://` only—rejecting `javascript:`, `data:`, `file:`).
- **SR-LOG-01 (Redacted Telemetry):** Application and proxy logs must never record case notes, reported URLs, perceptual/cryptographic hashes, session tokens, or plaintext PII. Log only allowlisted operational fields (`timestamp`, `request_id`, `route_template`, `status_code`, `duration_ms`).
- **SR-ERR-01 (Safe Error Responses):** Return generic, non-leaking error messages to clients; never expose stack traces, SQL errors, or internal file paths.

## 7. Supply Chain & Build Security (NIST SSDF / ASVS 5.0 Chapter V15)

- **SR-SC-01 (Pinned Dependencies & SBOM):** All npm, Python, and WASM build dependencies must be pinned with lockfiles/hashes, scanned on every PR, and accompanied by a generated SBOM prior to release.
- **SR-SC-02 (Secret Scanning):** Pre-commit and CI secret scanning must block any commit containing keys, tokens, or credentials.
