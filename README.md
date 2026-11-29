# Digital Shield

**Digital Shield** is a privacy-first platform designed to help consenting adults affected by non-consensual intimate image (NCII) distribution manage cases securely and prepare legitimate reporting and takedown documentation.

> **Project Status:** Foundation Phase (`AG TASK 001`). This repository currently contains architecture, security, privacy, and operational specifications. No application code, dependencies, or infrastructure have been deployed.

## Mission & Scope

- **Phase 1 (Initial):** Protect one consenting adult through secure, client-first case management, evidence organization, and legitimate, user-initiated reporting assistance.
- **Phase 2 (Future):** Expand into a global protection platform supporting authorized image and video perceptual fingerprinting, vetted platform integrations, and survivor assistance referrals.

## Core Principles

1. **Zero Default Media Storage:** Original intimate media is never uploaded to or stored on Digital Shield servers by default.
2. **Perceptual Hashes Are Sensitive Data:** Perceptual hashes (e.g., Meta PDQ) are treated as sensitive, potentially linkable derived data—never as anonymous or harmless.
3. **Human-in-the-Loop Reporting:** Digital Shield does not automatically submit takedown requests and does not assume public platform reporting APIs exist.
4. **Honest Technical Boundaries:** Perceptual hashing only supports matching on participating platforms that integrate a shared registry; it cannot prevent uploads across unrelated websites.
5. **Accessibility & Trauma-Informed Design:** All user-facing workflows target WCAG 2.2 AA compliance, clear language, and low-friction exit/deletion controls.

## Engineering Standards (Design References)

- Microsoft Security Development Lifecycle (SDL)
- Google Site Reliability Engineering (SRE) principles
- OWASP ASVS 5.0 (target verification baseline: Level 2, with Level 3 controls for case data, auth, and hash registries)
- OWASP Application Security guidance
- NIST Secure Software Development Framework (SSDF)
- WCAG 2.2 AA accessibility requirements

*(Note: These standards are used as design references; no compliance or certification is claimed without independent verification.)*

## Documentation Map

- **Architecture**
  - [System Overview](docs/architecture/system-overview.md)
  - [Repository Structure](docs/architecture/repository-structure.md)
  - [Technology Evaluation](docs/architecture/technology-evaluation.md)
  - [Implementation Roadmap](docs/architecture/implementation-roadmap.md)
  - [ADR 0001: Modular Monolith & Privacy-First Architecture](docs/decisions/0001-architecture.md)
  - [ADR 0002: Encryption & Key Management Architecture](docs/decisions/0002-encryption-and-key-management.md)
- **Security**
  - [Threat Model](docs/security/threat-model.md)
  - [Security Requirements](docs/security/security-requirements.md)
  - [Control Verification Matrix](docs/security/control-verification-matrix.md)
  - [Authentication, Recovery & Compromised Devices](docs/security/authentication-and-recovery.md)
  - [Browser Privacy Analysis](docs/security/browser-privacy-analysis.md)
  - [Security Policy](SECURITY.md)
- **Privacy**
  - [Data Minimization](docs/privacy/data-minimization.md)
  - [Consent & Deletion](docs/privacy/consent-and-deletion.md)
- **Operations**
  - [Reliability Objectives](docs/operations/reliability-objectives.md)
  - [Production Readiness & Release Gates](docs/operations/production-readiness.md)
- **Governance**
  - [Contributing Guide](CONTRIBUTING.md)
