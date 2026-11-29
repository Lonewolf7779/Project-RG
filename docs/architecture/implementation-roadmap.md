# Implementation Roadmap

This roadmap outlines the phased delivery of Digital Shield. Each phase is gated by explicit security, privacy, and reliability verification criteria (see [Production Readiness](../operations/production-readiness.md)).

## Phase 0: Production Engineering Foundation (`AG TASK 001` — Current)

- Establish repository structure and governance (`README.md`, `SECURITY.md`, `CONTRIBUTING.md`).
- Complete system architecture, ADR 0001, threat model, security requirements, privacy architecture, SRE objectives, and technology evaluation.
- **Exit Criteria:** Owner review and approval of architecture, technology choices, and open risk decisions.

## Phase 1A: Core Security, Contracts & WASM PDQ Feasibility Spike

- Define OpenAPI/JSON Schema contracts in `packages/contracts/`.
- Run a bounded feasibility spike for Meta PDQ compiled to WebAssembly in `packages/hashing/` using **synthetic, non-sensitive test images only** (e.g., public-domain geometric/landscape fixtures) to measure browser memory, execution time, and mobile compatibility.
- Scaffold `apps/api` (FastAPI + PostgreSQL migrations) and `apps/web` (Next.js + TypeScript) with CI secret scanning, SAST, dependency scanning, and linting active from commit one.

## Phase 1B: Single-Survivor Case Management & Assisted Reporting MVP

- Implement phishing-resistant authentication (Passkeys/WebAuthn + MFA fallback) and strict owner-only case authorization.
- Implement client-side encrypted case notes and URL/incident tracking.
- Implement client-side SHA-256 + optional consented PDQ hash generation (zero raw media upload).
- Implement minor-safety screening prompt and immediate safe referral workflow (NCMEC / IWF / local authorities) with zero media ingestion.
- Implement user-initiated reporting packet export (PDF/JSON/text summary for official platform forms and StopNCII/support referrals).
- **Exit Criteria:** All Phase 1 release gates passed (automated tests, ASVS 5.0 L2/L3 verification, WCAG 2.2 AA audit, backup restore drill, DPIA sign-off, independent security review, staging validation).

## Phase 2: Global Protection & Authorized Integrations (Future)

- Multi-tenant scaling, localization, and region-aware survivor support directory.
- Evaluate vPDQ / TMK+PDQF for client-side video perceptual fingerprinting.
- Establish formal legal and technical integrations with vetted platform trust-and-safety programs (no unauthenticated or unofficial scraping/APIs).
- High-availability PostgreSQL and multi-region disaster recovery validation.
