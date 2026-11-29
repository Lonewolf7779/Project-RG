# ADR 0001: Modular Monolith & Privacy-First Client-Side Hashing Architecture

- **Status:** Proposed (Pending Owner Approval)
- **Date:** 2026-11-17
- **Deciders:** Principal Architect, AppSec Lead, Privacy Engineer, SRE Lead

## Context

Digital Shield must protect consenting adults affected by non-consensual intimate image (NCII) distribution, starting with single-survivor case management and reporting assistance, and later scaling to authorized fingerprinting and platform integrations. The system handles extraordinarily sensitive personal and legal contexts where any data breach, unauthorized access, or accidental media retention could cause severe harm to survivors.

## Decision

1. **Adopt a Modular Monolith Backend (Python + FastAPI + PostgreSQL):**
   Implement all backend domains (`auth`, `cases`, `consent`, `hashing_registry`, `reporting`, `audit`) within a single deployable FastAPI application backed by PostgreSQL, rather than splitting into microservices.
2. **Adopt a TypeScript Web Client (Next.js) with Client-Side Media Processing:**
   Execute cryptographic hashing (Web Crypto API) and perceptual hashing (Meta PDQ via WebAssembly, subject to feasibility verification) strictly inside the user's browser so original intimate media is never uploaded to or stored on Digital Shield servers by default.
3. **Human-in-the-Loop Reporting Only:**
   Generate structured, user-reviewable takedown/reporting packets without automated submission or reliance on unverified third-party platform APIs.
4. **Cloud-Neutral Packaging with Azure as Future Target:**
   Avoid cloud-proprietary runtime coupling while designing container, secret-management, and PostgreSQL patterns to map cleanly to Azure in future deployment phases.

## Consequences

### Positive
- **Minimized Attack Surface:** No raw intimate media crosses the network or resides on servers by default, dramatically reducing breach impact and legal/compliance exposure.
- **Strong Operational Consistency:** Consent grants, retention metadata, and deletion state-machine transitions execute reliably in PostgreSQL.
- **Operational Simplicity:** Smaller operational footprint enables higher reliability and faster security patching during Phase 1.

### Negative & Risks
- **Client-Side Resource Constraints:** Browser-based WebAssembly PDQ hashing and video frame extraction (Phase 2) may be constrained on low-memory mobile devices.
- **Internal Discipline Required:** Without physical service boundaries, engineers must enforce module boundaries and authorization checks via code structure, static analysis, and automated tests.
- **Limited Automated Enforcement:** Without public platform takedown APIs, survivors must still submit reports through official platform channels or partner programs, which requires clear UX guidance.

## Alternatives Considered

- **Microservices Architecture:** Rejected due to premature operational complexity, distributed authorization risks, and unnecessary network overhead for Phase 1.
- **Server-Side Media Upload & Hashing:** Rejected due to unacceptable risk of intimate media exposure, server-side CSAM/minor-media liability, and violation of privacy-by-design principles.

## References

- [System Overview](../architecture/system-overview.md)
- [Technology Evaluation](../architecture/technology-evaluation.md)
- [Threat Model](../security/threat-model.md)
