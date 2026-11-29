# Consent Boundaries, Retention & Deletion

Survivor agency is a core architectural requirement. Consent must be granular, informed, revocable at any time, and backed by a reliable, truthful deletion workflow.

---

## 1. Consent Boundaries

Digital Shield separates consent into distinct, unbundled scopes (no blanket "agree to everything" gate):

| Consent Scope | Purpose | Default State | Revocable? |
| --- | --- | --- | --- |
| **Scope A: Account & Local Case Workspace** | Store pseudonymous account and client-encrypted case metadata (notes, URLs, timestamps) + wrapped DEK envelopes. | Explicit opt-in at signup | Yes (account deletion) |
| **Scope B: Save Derived Hashes to Case** | Store client-computed SHA-256 / PDQ hashes in the user's client-encrypted case for reporting packet generation. | **Off by default** (opt-in per item) | Yes (per-item or case deletion) |
| **Scope C: Assisted Reporting Packet Export** | Format user-selected case data client-side into a downloadable packet for user-initiated submission. | Explicit action per export | N/A (user downloads locally) |
| **Scope D: Phase 2 External Hash Sharing (Future)** | Share consented PDQ hashes with vetted, participating trust-and-safety partners. | **Off by default** (not active in Phase 1) | Yes (triggers revocation request to partners; see residual limits) |

### Honest Notice on Hash Sharing & External Services
Users must be informed clearly in plain language:
- Perceptual hashing only works on platforms that participate in a compatible hash-sharing registry; it **cannot** prevent uploads across unrelated or non-participating websites.
- If a user exports a packet or submits a hash to an external third-party service (e.g., StopNCII.org or a platform form), deleting the case in Digital Shield deletes Digital Shield's copy, while removal from an external third party is governed by that third party's revocation process and **is not instantaneous**.

---

## 2. Retention Requirements

| Data Category | Retention Period | Rationale |
| --- | --- | --- |
| **Active Case Ciphertext, Wrapped DEKs & Saved Hashes** | Until user deletes the case/account, OR after **12 months of account inactivity** (with advance notice only if user opted into discreet recovery contact, else auto-purge). | Prevents indefinite retention of abandoned sensitive records. |
| **Temporary Export Buffers** | **0 seconds persistent** (assembled client-side; never persisted on server). | Eliminates orphaned plaintext reporting files on servers. |
| **Active Session Records** | Max **12 hours** absolute / **30 minutes** idle. | Limits exposure on shared or compromised devices. |
| **Deletion Tombstones (Minimal)** | **35 days** (exceeding the 30-day backup window): stores only hashed `deletion_job_id` / `user_id_hash` and `completed_at`—zero case content or keys. | Prevents accidental resurrection of deleted accounts during a database backup restore. |
| **Redacted Operational Audit Logs** | **90 days** (security/integrity events only; zero PII/hashes/URLs). | Supports incident investigation without retaining survivor content. |
| **Encrypted Database Backups** | Max **30 days** rolling window. | Enables disaster recovery while bounding deleted-record persistence; paired with client-side encryption and post-restore tombstones. |

---

## 3. Corrected Deletion Model (Separated by Layer)

Under **Option C (Scoped Hybrid)** in [ADR 0002](../decisions/0002-encryption-and-key-management.md), server KMS destruction **cannot** erase independently client-encrypted data. Deletion therefore separates six distinct layers rather than conflating them:

1. **Database Record Deletion (`DB_PURGED`):**
   - Hard-delete case ciphertext, offending URLs, notes, saved hashes, and user profile records in PostgreSQL (`ON DELETE CASCADE`).
2. **Recovery-Wrapper Invalidation (`WRAPPERS_PURGED`):**
   - Hard-delete all server-stored **wrapped Case DEK envelopes** (PRF-wrapped, passphrase-wrapped, and Offline Recovery Secret-wrapped blobs) in PostgreSQL. Once purged, an Offline Recovery Secret written on paper cannot decrypt any live database record.
3. **Client-Held Key Destruction (Best-Effort on Active Device):**
   - The active browser tab immediately zeros in-memory `Case DEK` buffers and clears ephemeral session storage.
   - *Limitation:* Digital Shield **cannot** remotely erase keys, cached pages, or downloaded reporting packets on *other* offline devices, prior browser sessions, or OS swap files.
4. **Server-Managed Operational Key Destruction (`OP_KEYS_DESTROYED` — Account Deletion Only):**
   - **Individual Case Deletion:** Does **not** destroy shared server operational KMS keys or account-level keys, and does **not** revoke the user's active session. Case payloads are protected by client-side `Case DEK`s whose wrapped envelopes are purged in Step 2.
   - **Full Account Deletion:** Revokes/destroys *only* per-account KMS operational keys (e.g., an account-scoped recovery-contact encryption key if the user opted into recovery contact) and verifies destruction via KMS API read-back. Shared/global service KMS keys (such as session-signing keys) are never destroyed by user deletion.
5. **Backup Expiration & Tombstones (Bounded Window):**
   - Rolling encrypted backups expire automatically within **30 days**. Any backup restore must execute a mandatory post-restore reconciliation against the **35-day minimal deletion tombstone ledger** before opening traffic.
6. **External Partner Revocation (Phase 2 Only):**
   - If Phase 2 external hash sharing (Scope D) is ever enabled and consented, deletion dispatches an asynchronous revocation request to participating partners. Removal by external partners is governed by partner SLAs and **cannot be guaranteed instantaneous**.

---

## 4. Idempotent State Machine & User-Visible Deletion States

Each deletion request creates a durable `deletion_job` keyed by idempotency key (`target_type`, `target_id`):

- **Internal States (Individual Case Deletion):** `REQUESTED` → `DB_AND_WRAPPERS_PURGED` → `PARTNER_REVOCATION_QUEUED` (Phase 2 only) → `COMPLETED` (or `FAILED_RETRYABLE`).
- **Internal States (Full Account Deletion):** `REQUESTED` → `SESSIONS_REVOKED` → `DB_AND_WRAPPERS_PURGED` → `OP_KEYS_DESTROYED` (per-account keys only, when applicable) → `PARTNER_REVOCATION_QUEUED` (Phase 2 only) → `COMPLETED` (or `FAILED_RETRYABLE` with exponential backoff and SRE alerting).
- **Truthful User-Visible Deletion States:**
  - **Deleted from Active Service:** Active sessions revoked, database ciphertext and wrapped DEK envelopes purged, and active browser tab keys cleared.
  - **Deletion Pending Verification / Retry:** Access and sessions are already revoked and database ciphertext is purged, while background verification (e.g., KMS operational key read-back or Phase 2 partner revocation) is retrying.
  - **Residual Scope Notice (Always Shown):** Clearly informs the survivor that (a) rolling encrypted backups expire within 30 days, (b) previously downloaded reporting packets or other signed-in devices must be cleared manually on those devices, and (c) external submissions (e.g., StopNCII or platform forms) are not automatically recalled by deleting a Digital Shield account.
