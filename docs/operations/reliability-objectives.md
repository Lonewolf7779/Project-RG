# Reliability Objectives (SRE)

Guided by **Google Site Reliability Engineering (SRE)** principles, Digital Shield balances availability and safety. For a survivor platform, **privacy and data integrity take precedence over uptime**: if a security control (such as authorization, encryption, or log redaction) fails, the system must fail closed rather than serve unverified or leaking responses.

> **Status:** All SLIs, SLOs, and operational targets below are **Planned** for Phase 1B staging/production. No infrastructure or monitoring is currently deployed.

---

## 1. Service Level Indicators (SLIs) & Objectives (SLOs)

| User Journey | SLI Definition | Phase 1 Target SLO | Error Budget (30-Day) |
| --- | --- | --- | --- |
| **Authentication & Session Validation** | Proportion of valid auth/session requests returning HTTP 2xx/3xx within 500 ms. | **99.9%** | 43.2 minutes |
| **Case Read / Write & Deletion** | Proportion of authenticated case API requests succeeding without 5xx errors within 750 ms. | **99.9%** | 43.2 minutes |
| **Reporting Packet Export** | Proportion of user-initiated packet exports completing without 5xx errors within 3,000 ms. | **99.5%** | 3.6 hours |
| **Web Client Availability** | Proportion of synthetic edge checks returning HTTP 200 for `apps/web` shell within 1,000 ms. | **99.9%** | 43.2 minutes |
| **Client-Side Hashing (Local)** | Measured in browser telemetry-free synthetic E2E tests (no server SLI; runs locally). | 100% completion on supported browsers within 5 s for standard test image | N/A |

### Error Budget Policy
- If the 30-day error budget is exhausted, non-security feature work freezes and engineering prioritizes reliability, database query tuning, or dependency stability.
- Security patches and consent/deletion fixes are **never** blocked by an error-budget freeze.

---

## 2. Recovery Objectives (RPO & RTO)

- **Recovery Point Objective (RPO):** <= **15 minutes** (automated PostgreSQL continuous WAL archiving / point-in-time recovery).
- **Recovery Time Objective (RTO):** <= **2 hours** for full service restoration from encrypted backups to a clean cloud-neutral environment.
- **Deletion Precedence:** Backup restoration procedures must execute a mandatory post-restore reconciliation against the 35-day minimal deletion tombstone ledger before opening traffic, ensuring accounts or cases deleted prior to the incident are not resurrected from rolling backups.

---

## 3. Privacy-Safe Observability

- **Metrics:** Aggregate counters and latency histograms (`http_requests_total`, `http_request_duration_seconds`, `db_pool_active_connections`, `purge_job_last_success_timestamp`) labeled only by route template and status code—never by `user_id`, `case_id`, or URL.
- **Alerting:** Page on-call only for actionable SLO burn-rate alerts, database saturation, failed backup jobs, or failed retention-purge jobs.
- **No PII in Traces:** Distributed tracing (if enabled) must scrub headers, cookies, query strings, and payloads at the collector.
