# Privacy Architecture & Data Minimization

Digital Shield is built on **privacy-by-default** and **data minimization**. Because any stored metadata about non-consensual intimate image (NCII) distribution can endanger a survivor if exposed, the system collects only the minimum data strictly necessary for the user's chosen workflow.

---

## 1. Fundamental Privacy Rules

1. **Zero Default Media Storage:** Original intimate images or videos **must never** be uploaded to, transmitted to, or stored on Digital Shield servers by default. All media inspection and hashing happen locally in the user's browser.
2. **Perceptual Hashes Are Sensitive Data:** Perceptual hashes (such as Meta PDQ) are **not** anonymous or harmless. They can reveal visual similarity to an original image, confirm possession/existence of specific media, and link cases across contexts. Perceptual hashes must be treated with the same confidentiality, encryption, access control, and deletion guarantees as personal case records.
3. **No Silent Telemetry:** No third-party analytics, ad trackers, session replay tools, or crash reporters that capture DOM content, URLs, or form inputs may be embedded in Digital Shield.

---

## 2. Data Collected by Feature

| Feature | Minimum Data Collected | Storage Location & Protection |
| --- | --- | --- |
| **Account & Authentication** | Pseudonymous user ID (UUID), WebAuthn credential ID & public key (or salted Argon2id hash + TOTP secret if password fallback is enabled), optional recovery contact (off by default). | PostgreSQL; optional recovery contact KMS-encrypted; short-lived `HttpOnly` session. |
| **Case Management (Phase 1)** | Case ID (UUID), client-encrypted case payload (case label, incident timestamps, platform name, offending URLs, user-authored notes). | PostgreSQL stores **ciphertext only** (encrypted client-side under [ADR 0002](../decisions/0002-encryption-and-key-management.md)). |
| **Local Media Fingerprinting** | **Raw media:** Never collected. **Derived hashes (optional):** User may opt to save SHA-256 and/or PDQ hash + quality score to their case. | Computed in browser Web Worker; raw media discarded from memory immediately. Saved hashes are client-encrypted before storage. |
| **Assisted Reporting Packet** | User-selected subset of case URLs, timestamps, hashes, and attestation text formatted for export. | Assembled **client-side** on demand; never persisted on Digital Shield servers. |
| **Consent Ledger** | Consent grant/withdrawal timestamps, scope identifier, policy version. | PostgreSQL; minimal non-content record. |
| **Deletion Tombstones & Audit Logs** | Event type (e.g., `case.deleted`, `auth.login_success`), timestamp, `request_id`, pseudonymous `user_id` hash. | Append-only log sink / 35-day tombstone table; **zero** PII, URLs, notes, or hashes. |

---

## 3. Data Never Collected by Default

- Original intimate images, videos, thumbnails, or raw pixel buffers.
- Government IDs, legal names, physical addresses, or phone numbers (unless future legal/partner verification explicitly requires it with separate opt-in consent).
- Device fingerprints, precise geolocation, or browsing history.
- Third-party advertising/analytics identifiers.
- Unredacted client IP addresses in long-term logs.

---

## 4. Minor-Safety Boundary & Order of Operations (Critical)

Digital Shield's initial product is designed **exclusively for consenting adults (18+) regarding imagery created when all depicted individuals were adults (18+)**.

### Mandatory Order of Operations
**Eligibility and minor-safety guidance MUST appear *before* any media selection control, file picker, or client-side hashing workflow is rendered or enabled:**

```text
[1. Eligibility & Minor-Safety Screen]
    |-- User confirms: (a) 18+ AND (b) imagery does NOT depict anyone under 18
    |       --> Proceed to [2. Case Workspace & Media Selection / Local Hashing]
    |
    '-- User indicates minor involvement OR is unsure
            --> HARD STOP: Media picker & hashing remain disabled/unreachable.
            --> Display [Safe Minor-Protection Referral Screen]
```

### Strict Non-Ingestion & Safe Referral Workflow
- **Zero Collection / Hashing / Upload / Retention:** Digital Shield **must never** collect, hash (cryptographically or perceptually), upload, cache, or retain imagery created when someone was under 18 (or suspected CSAM/CSAE) in the initial product.
- **Safe Referral Screen:** Present a clear, non-judgmental, trauma-informed referral screen directing the user to authorized child-protection services:
  - **Take It Down (NCMEC):** `https://takeitdown.ncmec.org/` (for imagery taken when a person was under 18).
  - **NCMEC CyberTipline:** `https://report.cybertip.org/` (United States / international coordination).
  - **Internet Watch Foundation (IWF):** `https://www.iwf.org.uk/` (UK / international).
  - **INHOPE Network / Local Child Protection & Law Enforcement:** Guidance to contact national hotlines or local authorities without forwarding or duplicating the imagery.
- **Jurisdiction-Dependent Legal Review Flag:** Mandatory reporting laws, age-verification standards, and statutory obligations vary significantly by jurisdiction (e.g., US 18 U.S.C. § 2258A, UK Online Safety Act, EU/national laws). **Qualified legal counsel must review and approve** the exact eligibility wording, referral copy, and any jurisdictional obligations before Phase 1B staging/production launch.

---

## 5. Safe Referral to Established Protection Services

Because Digital Shield does not assume public platform reporting APIs exist and never auto-submits takedowns, the platform provides curated, verified links and guidance to established adult survivor support and hash-sharing programs:

- **StopNCII.org** (for eligible consenting adults seeking cross-platform hash sharing with participating tech companies).
- **Cyber Civil Rights Initiative (CCRI)** (crisis helpline and legal/safety resources).
- **Official Platform Reporting Portals** (direct links to major platforms' NCII reporting forms, paired with the user's exported reporting packet).
- **Local Law Enforcement & Legal Aid** (guidance on preserving evidence locally without uploading intimate media to unvetted services).

---

## 6. Access Restrictions & Audit Requirements

- **Access Restrictions:** Only the authenticated case owner may decrypt, read, export, or delete their case metadata and hashes. Support or engineering staff have **no access** to client-encrypted case contents.
- **Audit Requirements:** Every authentication event, privilege escalation, consent change, reporting export, and deletion state transition emits a redacted audit record (`event_type`, `timestamp`, `actor_pseudonym`, `outcome`). Audit logs must never contain case notes, URLs, or media hashes.
