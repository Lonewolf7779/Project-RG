# System Overview

## 1. Mission & Phased Scope

Digital Shield is a privacy-first platform designed to support consenting adults affected by non-consensual intimate image (NCII) distribution.

- **Phase 1 (Single-Survivor Case Management & Assisted Reporting):**
  Provide a secure, trauma-informed workspace for one consenting adult to document incidents (URLs, timestamps, platform names, user-authored notes), compute cryptographic and perceptual hashes locally in the browser without uploading raw intimate media, and generate structured, user-initiated reporting packets for legitimate platform reporting channels or legal/support referrals.
- **Phase 2 (Global Protection & Authorized Integrations):**
  Scale the modular monolith to support multi-tenant survivor accounts, authorized image and video perceptual fingerprinting (e.g., PDQ / vPDQ), vetted partner/platform hash-sharing integrations where formal agreements exist, and localized survivor assistance referrals.

## 2. Architectural Style: Modular Monolith

Digital Shield adopts a **modular monolith** architecture rather than microservices:

- **Frontend (`apps/web`):** Next.js (TypeScript) serving a WCAG 2.2 AA accessible, trauma-informed web interface. Sensitive media inspection and hashing execute strictly inside the user's browser (Web Workers + Web Crypto API + WebAssembly).
- **Backend (`apps/api`):** Python + FastAPI organized into strongly isolated domain modules (`auth`, `cases`, `hashing_registry`, `consent`, `reporting`, `audit`) communicating via explicit internal interfaces.
- **Database:** PostgreSQL as the single transactional source of truth, using row-level/query-level tenant isolation, client-side encryption for sensitive case payloads (per [ADR 0002](../decisions/0002-encryption-and-key-management.md)), and an idempotent deletion state machine.

### Why Modular Monolith?

| Dimension | Modular Monolith Choice | Trade-Off |
| --- | --- | --- |
| **Security Surface** | Single backend trust boundary; no inter-service network hops or distributed token sprawl. | Requires strict internal module boundaries and disciplined dependency rules so modules do not bypass authorization checks. |
| **Transactional Integrity** | ACID transactions across case creation, consent grants, and hard deletion in PostgreSQL. | Vertical scaling ceiling on a single database primary (mitigated via read replicas/partitioning in Phase 2). |
| **Operational Simplicity** | Minimal deployment footprint, simpler incident response, lower SRE overhead for a small team. | All backend modules share release cadence; a bug in one module can affect process availability unless isolated. |
| **Future Extraction** | Clear module interfaces allow extracting high-throughput workloads (e.g., Phase 2 batch hash-matching) if proven necessary. | Prematurely splitting into microservices is explicitly avoided. |

## 3. Core Trust & Data Flow Boundaries

```text
+-----------------------------------------------------------------------+
| User Browser (Untrusted Network, Trusted Local Execution Context)     |
|                                                                       |
|  [Raw Intimate Media] ---> [Web Worker Sandbox]                       |
|                             |-- Web Crypto (SHA-256, Client DEK wrap) |
|                             |-- WASM PDQ (Perceptual Hash)            |
|                             '-- Raw Media Discarded from Memory       |
|                                      |                                |
|  Only Encrypted Metadata + Optional Consented Hash                    |
+--------------------------------------|--------------------------------+
                                       | HTTPS (TLS 1.3)
                                       v
+-----------------------------------------------------------------------+
| Backend Modular Monolith (FastAPI)                                    |
|  - Edge/API Gateway: Rate Limiting, CSRF/CORS, Strict CSP Headers     |
|  - Auth Module: Passkeys/MFA, Short-Lived Sessions                    |
|  - Cases Module: Strict Owner-Only Authorization (ABAC/RBAC)          |
|  - Consent & Deletion Module: Explicit Scopes, Cryptographic Erasure  |
|  - Reporting Module: User-Initiated Packet Export (No Auto-Submit)    |
|  - Audit Module: Redacted Security Events (Zero PII/Media/Hashes)     |
+--------------------------------------|--------------------------------+
                                       | TLS + Least-Privilege DB Role
                                       v
+-----------------------------------------------------------------------+
| PostgreSQL (Encrypted at Rest + Envelope-Encrypted Sensitive Columns) |
+-----------------------------------------------------------------------+
```

## 4. Explicit System Non-Goals & Constraints

1. **No Default Upload or Storage of Intimate Media:** Original intimate images or videos must never be transmitted to or stored by Digital Shield servers by default.
2. **No Automated Takedown Submission:** Digital Shield prepares structured reporting packets for the user to review and submit through official channels. It never submits takedown requests automatically without explicit user action.
3. **No Assumed Public Platform APIs:** Most social, hosting, and search platforms do not offer public takedown APIs. Reporting workflows rely on user-guided web forms, documented abuse contacts, and established programs (such as StopNCII.org) where eligible.
4. **Perceptual Hashing Is Not Universal Prevention:** Perceptual hashes only enable matching on platforms that actively participate in a hash-sharing registry. They do not block uploads across unrelated or non-participating websites.
5. **Strict Minor-Safety Boundary:** Digital Shield is for consenting adults. Any indication that media involves a minor triggers an immediate stop to ingestion/hashing and a safe referral to mandated reporting and child-protection authorities (see [docs/privacy/data-minimization.md](../privacy/data-minimization.md)).

## 5. Cloud-Neutral Infrastructure & Future Azure Option

- Application workloads are packaged as standard OCI containers with health/readiness probes and 12-factor configuration injected via a secret manager at runtime.
- PostgreSQL uses standard SQL/migrations without proprietary database extensions that lock into a single cloud vendor.
- **Azure Deployment Option:** When cloud provisioning is approved in a later phase, the architecture maps cleanly to Azure Container Apps (or AKS), Azure Database for PostgreSQL Flexible Server, Azure Key Vault (envelope KEKs), and Azure Front Door / WAF—without rewriting application logic.
