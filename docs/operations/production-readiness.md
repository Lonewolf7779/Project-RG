# Production Readiness & Release Gates

Digital Shield must pass every release gate below before any public or beta survivor traffic is permitted.

> **Current Foundation Status (`AG TASK 001`):**
> - **Implemented Controls:** Repository structure, `.gitignore`, `.editorconfig`, contributor/security policies, architecture specification, threat model, privacy architecture, and release gate definitions.
> - **Planned Controls:** All automated CI checks, application security controls, runtime monitoring, backup drills, and external assessments below are **Planned** and not yet implemented.

---

## Release Gate Checklist

| # | Gate | Required Evidence & Acceptance Criteria | Current Status |
| --- | --- | --- | --- |
| 1 | **Automated Testing** | Unit, integration, and E2E tests pass in CI (`apps/web`, `apps/api`, `packages/hashing`) using synthetic fixtures only; cross-user isolation and deletion tests pass 100%. | Planned |
| 2 | **Security Verification** | SAST (TypeScript + Python) zero high/critical findings; DAST scan against staging; OWASP ASVS 5.0 L2/L3 verification checklist completed with evidence. | Planned |
| 3 | **Dependency Scanning** | Lockfile integrity verified; SCA (npm + Python + WASM native deps) zero known critical/high unmitigated CVEs; SBOM generated per release. | Planned |
| 4 | **Secret Scanning** | Pre-commit and CI secret scanning active on full git history; zero secrets, keys, or production config values present. | Planned |
| 5 | **Accessibility (WCAG 2.2 AA)** | Automated accessibility checks (e.g., axe-core) zero violations plus manual keyboard-only and screen-reader (NVDA/VoiceOver) verification on all core flows, including Quick Exit. | Planned |
| 6 | **Monitoring & Alerting** | Privacy-safe metrics, SLO burn-rate alerts, and canary log-redaction tests verified in staging (zero PII/hashes/URLs in logs). | Planned |
| 7 | **Backup Restoration** | Automated encrypted PostgreSQL backup + PITR restore drill executed successfully in staging within RTO (<= 2 hours) and RPO (<= 15 minutes), verifying cryptographic erasure of deleted accounts. | Planned |
| 8 | **Incident Response** | Documented IR runbooks (account compromise, suspected data exposure, key rotation, minor-safety escalation) and tabletop exercise completed. | Planned |
| 9 | **Privacy Review** | Data Protection Impact Assessment (DPIA) completed; retention purge jobs, consent boundaries, and minor-safety referral flow verified; legal counsel sign-off on minor-report handling. | Planned |
| 10 | **Independent Security Assessment** | External penetration test and cryptography/WASM review completed; all critical/high findings remediated and re-tested. | Planned |
| 11 | **Staging Validation** | Full release candidate deployed to isolated staging environment matching production topology; smoke tests and soak test pass without SLO regression. | Planned |
| 12 | **Production Approval** | Formal sign-off from Project Owner, AppSec Lead, Privacy Lead, and SRE Lead; rollback plan verified. | Planned |
