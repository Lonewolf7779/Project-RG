# Technology Evaluation

This document evaluates the proposed technology stack for Digital Shield. Claims regarding licenses and project status were verified against official documentation where possible; any unverified performance or compatibility assumptions are explicitly marked as **Unverified / Requires Spike**.

---

## 1. Frontend Framework: Next.js (App Router)

- **Purpose:** Render the survivor-facing web application, enforce strict Content Security Policy (CSP) and security headers, and host client-side Web Crypto and WebAssembly hashing workflows.
- **Benefits:** Strong TypeScript support, mature routing/layout model, built-in static/SSR flexibility, large ecosystem for accessible UI primitives.
- **Limitations:** Server-Side Rendering (SSR) introduces server-side state/caching risks if sensitive case data is accidentally rendered on the server; client-only data fetching and strict `Cache-Control: no-store` are required for case views.
- **Security Considerations:** Must disable server-side caching for authenticated routes, enforce strict CSP (no `unsafe-inline` scripts), and audit any third-party React packages for supply-chain risk.
- **Maintenance Considerations:** Rapid major-release cadence; requires pinning versions and timely security patching.
- **License:** MIT License (verified against Next.js / Vercel documentation).
- **Alternatives:** Remix / React Router v7, SvelteKit, static React + Vite SPA.
- **Recommendation:** **Approve with guardrails** — use Next.js with strict client-side isolation for all sensitive case/media operations and `no-store` headers on authenticated routes.

## 2. Frontend & Contract Language: TypeScript

- **Purpose:** Provide static type safety across `apps/web`, `packages/contracts`, and `packages/hashing`.
- **Benefits:** Prevents common type-coercion bugs, enables shared API contract validation, improves refactoring safety.
- **Limitations:** Type safety disappears at runtime unless paired with runtime schema validation (e.g., Zod or JSON Schema validators).
- **Security Considerations:** Must enable `strict: true` in `tsconfig.json` and validate all external/API inputs at runtime.
- **Maintenance Considerations:** Very low maintenance burden; industry standard.
- **License:** Apache-2.0 License *(standard TypeScript license; exact repo header to be verified upon installation)*.
- **Alternatives:** Plain JavaScript with JSDoc.
- **Recommendation:** **Approve.**

## 3. Backend Framework: Python + FastAPI

- **Purpose:** Implement the modular monolith API (`apps/api`) handling auth, case metadata, consent ledger, deletion orchestration, and reporting packet generation.
- **Benefits:** Automatic OpenAPI schema generation, Pydantic request/response validation, strong async I/O support, readable codebase, strong security/cryptography library ecosystem (`cryptography`, `argon2-cffi`).
- **Limitations:** Single-process Python GIL limits CPU-bound work (mitigated because heavy media hashing occurs client-side, not on the API server).
- **Security Considerations:** Must enforce strict Pydantic validation (reject extra fields), rate limiting, CSRF/origin protections, and structured redacted logging.
- **Maintenance Considerations:** Active community and predictable release cycle; requires disciplined dependency pinning (`uv`/`pip-tools` with hashes).
- **License:** MIT License (verified against FastAPI GitHub repository).
- **Alternatives:** Django + Django REST Framework, Go (Echo/Chi), Rust (Axum).
- **Recommendation:** **Approve** — strong fit for a modular monolith with strict schema contracts.

## 4. Primary Database: PostgreSQL

- **Purpose:** Store user accounts, encrypted case metadata, consent records, optional consented hash references, and redacted audit logs.
- **Benefits:** ACID transactions (critical for atomic consent withdrawal and deletion), Row-Level Security (RLS) capabilities for defense-in-depth tenant isolation, mature backup/PITR tooling, cloud-neutral portability.
- **Limitations:** Requires careful connection pooling (e.g., PgBouncer) and schema migration discipline at scale.
- **Security Considerations:** Enforce TLS for all connections, least-privilege application DB roles (no superuser), column-level envelope encryption for sensitive case fields, and encrypted automated backups.
- **Maintenance Considerations:** Long-term support releases (major versions supported for 5 years by PostgreSQL Global Development Group).
- **License:** PostgreSQL License (permissive BSD/MIT-like open-source license, verified against postgresql.org).
- **Alternatives:** MySQL 8, SQLite (insufficient for multi-user production concurrency).
- **Recommendation:** **Approve.**

## 5. Client-Side Cryptography: Web Crypto API

- **Purpose:** Compute SHA-256 cryptographic hashes of user-selected files and perform client-side key wrapping / envelope encryption in the browser without uploading raw media.
- **Benefits:** Built into all modern browsers (zero third-party dependency), hardware-accelerated, non-extractable `CryptoKey` support, standards-based (W3C).
- **Limitations:** Requires secure context (`HTTPS` or `localhost`); subtle API ergonomics require careful wrapper abstraction and unit testing.
- **Security Considerations:** Never store plaintext symmetric keys in `localStorage`; prefer non-extractable keys in IndexedDB or session-derived keys.
- **Maintenance Considerations:** Zero external package maintenance; maintained by browser vendors.
- **License:** W3C Web Standard (browser-native).
- **Alternatives:** `libsodium.js` (WASM) for algorithms not in Web Crypto (e.g., Argon2id or XChaCha20).
- **Recommendation:** **Approve** for SHA-256 and AES-GCM; evaluate `libsodium.js` if client-side Argon2id/XChaCha20 is needed.

## 6. Browser-Side Perceptual Hashing: Meta PDQ & WebAssembly

- **Purpose:** Generate 256-bit perceptual image hashes (PDQ) locally in the browser so visually similar/recompressed copies can be matched against authorized registries without uploading original intimate images.
- **Benefits:** Open-source reference implementation in `facebook/ThreatExchange`; 256-bit compact representation; industry adoption in trust-and-safety ecosystems (e.g., StopNCII-aligned workflows).
- **Limitations:**
  - Official reference implementation is C++ (with Python/other wrappers in community); **browser-side WebAssembly compilation and memory/performance on mobile devices are currently Unverified / Requires Spike**.
  - PDQ is designed for images, not video (video requires frame sampling or vPDQ in Phase 2).
  - Perceptual hashes are **not** irreversible/anonymous: they can leak similarity information and are vulnerable to targeted adversarial perturbations or false positives if thresholds are misconfigured.
- **Security Considerations:** Execute WASM in a dedicated Web Worker with strict memory bounds, zero network access, and explicit buffer zeroing after hashing. Treat resulting PDQ hashes as sensitive derived data.
- **Maintenance Considerations:** Community WASM ports vary in maintenance quality; compiling directly from the audited Meta ThreatExchange C++ source (or a pinned, audited Rust/C++ build) is safer than an unmaintained npm wrapper.
- **License:** Meta ThreatExchange PDQ is released under the **BSD License** (verified against `facebook/ThreatExchange` documentation; check individual utility headers such as `CImg.h` if any are included during build).
- **Alternatives:** PhotoDNA (proprietary/restricted license, requires Microsoft approval), pHash (less standardized in NCII registries).
- **Recommendation:** **Approve for Phase 1A Feasibility Spike** before committing to production use.

## 7. Infrastructure: Cloud-Neutral Containers + Future Azure Option

- **Purpose:** Package `apps/web` and `apps/api` portably without vendor lock-in, with Microsoft Azure as a planned future hosting target.
- **Benefits:** OCI containers + standard PostgreSQL + Terraform/OpenTofu IaC allow local staging, sovereign/non-profit cloud hosting, or Azure deployment without code rewrites.
- **Limitations:** Requires maintaining cloud-agnostic abstractions for object storage (if ever used for encrypted non-media exports) and secret injection.
- **Security Considerations:** Non-root container images, minimal base images (distroless/slim), signed container digests, no secrets baked into images.
- **Maintenance Considerations:** Standard container/IaC lifecycle.
- **License:** Depends on chosen IaC/orchestration tooling (e.g., OpenTofu MPL-2.0; Docker/OCI standards).
- **Alternatives:** AWS-native (ECS/RDS), GCP-native (Cloud Run/Cloud SQL).
- **Recommendation:** **Approve.**
