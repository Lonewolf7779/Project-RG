# ADR 0002: Encryption, Key Lifecycle & Recovery Architecture

- **Status:** Proposed (Pending Owner Approval)
- **Date:** 2026-11-17
- **Deciders:** Principal Cryptography Engineer, AppSec Architect, Privacy Engineer, SRE Lead
- **Supersedes / Clarifies:** Key-management and recovery ambiguities in ADR 0001 and prior `TASK 001C` drafts

---

## 1. Context

Digital Shield stores sensitive survivor case metadata (incident timestamps, platform names, offending URLs, user-authored notes) and optionally user-consented derived hashes (SHA-256, Meta PDQ). Raw intimate media is **never** uploaded or stored by default.

This ADR defines:
1. The storage encryption model (Scoped Hybrid — Option C).
2. The complete **encryption-key lifecycle** (generation, storage, wrapping, unlocking, recovery, consent withdrawal, and backup impact).
3. **WebAuthn PRF** compatibility boundaries and safe fallback behavior.
4. **Encrypted-data recovery** vs. **account recovery**.

---

## 2. Storage Encryption Model Comparison

| Criterion | A: Server-Managed KMS Envelope | B: Pure Client-Held E2EE | C: Scoped Hybrid (Recommended) |
| --- | --- | --- | --- |
| **Survivor Privacy** | Server can decrypt case metadata in memory. | Highest: server stores ciphertext only. | **High:** Sensitive payloads (notes, URLs, saved hashes) are client-encrypted; server only reads pseudonymous auth/consent/deletion metadata. |
| **Insider Threats** | Privileged operators/KMS access could expose plaintext. | Strongest resistance. | **Strong resistance** for all case content and hashes. |
| **Account & Data Recovery** | Standard KMS recovery. | High lockout risk if recovery phrase is lost. | Structured Offline Recovery Key + optional Passkey PRF unlocking. |
| **Future Integrations (Phase 2)** | Easy server-side formatting. | Harder without per-session client unlock. | **Clean fit:** Phase 1 stays client-encrypted; Phase 2 external sharing uses explicit per-action client re-encryption. |

---

## 3. Encryption-Key Lifecycle (Option C)

1. **Key Generation (Client-Side Only):**
   - A random 256-bit **User Master Key (UMK)** or per-case **Case DEK** (AES-256-GCM) is generated strictly inside the survivor's browser using the Web Crypto API (`crypto.subtle.generateKey` / `crypto.getRandomValues`).
   - Plaintext Case DEKs exist **only in ephemeral browser memory** during an active unlocked session. The API server and PostgreSQL **never** receive plaintext Case DEKs.
2. **Which Components Access Plaintext Keys:**
   - **Browser main/worker memory (while unlocked):** Yes, to encrypt/decrypt case payloads and assemble reporting packets client-side.
   - **API server, PostgreSQL, KMS, and SRE/operators:** **Never** have access to plaintext Case DEKs.
   - **Server-managed KMS:** Used *only* for server operational secrets (session signing keys, optional KMS-encrypted recovery contact if user opts in). **Server KMS destruction cannot erase independently client-encrypted data.**
3. **Key Wrapping & Storage:**
   - To allow unlocking across sessions/devices without storing plaintext keys on disk, the browser wraps the `Case DEK` into one or more **Key-Wrapping Envelopes** using AES-KW or AES-GCM:
     - **Primary Wrapper (PRF-capable Passkey, when supported):** Derived via HKDF from the 32-byte WebAuthn PRF output.
     - **Fallback Primary Wrapper (when PRF is unsupported):** Derived in the browser from a user-chosen **Encryption Passphrase** (via Argon2id/PBKDF2) so users on unsupported browsers/OSes can still unlock cases.
     - **Recovery Wrapper (Required at Setup):** Derived from a high-entropy **Offline Recovery Secret** (e.g., 256-bit random secret displayed once as a printable/copyable code).
   - The resulting **wrapped DEK envelopes** (ciphertext blobs) are stored alongside the encrypted case payload in PostgreSQL. Without the PRF secret, Encryption Passphrase, or Offline Recovery Secret, the wrapped blobs are useless.
4. **Unlocking Encrypted Cases:**
   - User authenticates to the server (Passkey or fallback auth), receives a short-lived `HttpOnly` session cookie, and fetches their encrypted case payload + wrapped DEK envelope(s).
   - Browser unwraps the `Case DEK` in memory (via WebAuthn PRF, Encryption Passphrase, or Offline Recovery Secret) and decrypts the case locally.
5. **Lost Devices & Recovery:**
   - If the user loses their primary Passkey/device, they authenticate via a backup Passkey or account recovery flow, then enter their **Offline Recovery Secret** to unwrap the `Case DEK` in the browser and re-wrap it under a new Passkey/Passphrase.
   - **Permanent Key Loss:** If a user loses *all* Passkeys/Passphrases *and* their Offline Recovery Secret, encrypted case payloads are **permanently unrecoverable**.
6. **Consent Withdrawal & Deletion:**
   - Withdrawing consent / deleting a case hard-deletes **both** the encrypted case ciphertext **and** all server-stored wrapped DEK envelopes (including the recovery-wrapped blob) in PostgreSQL, and clears ephemeral keys in the browser.
   - Once the wrapped DEK envelopes are purged from PostgreSQL, even an Offline Recovery Secret written on paper cannot decrypt anything unless an attacker also holds an unexpired backup.
7. **Encrypted Backups:**
   - Rolling encrypted database backups (<= 30 days) contain only client-encrypted ciphertext and wrapped DEK envelopes. Server KMS rotation does not decrypt them, and client-side key destruction + 35-day post-restore deletion tombstones bound post-deletion persistence.

---

## 4. WebAuthn Assumptions & Browser Compatibility

We explicitly distinguish five separate concepts:
1. **WebAuthn Authentication:** Standard FIDO2 challenge-response proving identity to the server. Widely supported across modern browsers.
2. **Passkey Credential Storage:** Synced or device-bound asymmetric keypairs managed by OS/password managers.
3. **WebAuthn PRF Extension:** An optional extension returning a deterministic 32-byte secret derived from a passkey. **PRF is NOT universally supported.** While recent Chrome/Edge (116+), Safari (18+ on macOS 15+/iOS 18+), and desktop Firefox (139+) support PRF, older OS/browser versions, older Windows 10/11 builds without `hmac-secret` Windows Hello support, and some third-party password-manager extensions **do not** reliably support PRF.
4. **Application-Level Encryption Keys (`Case DEK`):** AES-256-GCM keys managed by Digital Shield's client-side Web Crypto layer.
5. **Offline Recovery Secrets:** Independent high-entropy secrets used to wrap the `Case DEK` for cross-device/lost-device recovery.

### Safe Fallback Behavior
- During Passkey registration/login, `apps/web` probes whether the authenticator/browser returned a valid PRF output (`getClientCapabilities` / `extensions.prf.enabled`).
- **If PRF is supported:** Offer seamless Passkey-assisted unlocking (plus mandatory Offline Recovery Secret backup).
- **If PRF is NOT supported:** WebAuthn is still used for **authentication** to the server, while `Case DEK` wrapping/unlocking automatically falls back to the user's **Encryption Passphrase** (plus mandatory Offline Recovery Secret). The user is never blocked or silently downgraded to unencrypted storage.

---

## 5. Key Recovery Design Comparison

| Criterion | A: Offline Recovery Secret Only | B: WebAuthn PRF Only | C: Hybrid (PRF Where Supported + Passphrase Fallback + Offline Recovery Secret) — **Recommended** |
| --- | --- | --- | --- |
| **Security** | High (no server plaintext). | High, but single-authenticator lock-in. | **High:** Zero server plaintext; independent recovery wrapper. |
| **Usability** | Tedious if user must type a 32-char code on every login. | Best UX when supported, but **breaks** on unsupported OS/browsers. | **Balanced:** Seamless PRF unlock where supported; passphrase unlock elsewhere; recovery secret needed only on device loss. |
| **Browser Compatibility** | Universal. | Fails on older OS/browsers and some password managers. | **Universal** via automatic passphrase fallback. |
| **Lost-Device Recovery** | Works if recovery secret is saved. | **Fails** if passkey is device-bound and lost. | **Works** via Offline Recovery Secret (re-wraps DEK to new device). |
| **Account Takeover** | Attacker needs session + recovery secret. | Attacker needs stolen unlocked passkey. | Same high bar; requires both server auth AND unwrapping secret. |
| **Shared-Device Risks** | Risk if recovery code is saved in browser/Downloads. | Risk if OS user account is shared and unlocked. | Requires user guidance not to store recovery code in shared Downloads/cloud sync. |
| **Permanent Key Loss** | Possible if secret is lost. | High if device is lost without synced passkey. | Possible only if *both* primary unlock method AND Offline Recovery Secret are lost. |

### Account Recovery vs. Encrypted-Data Recovery
- **Account Recovery:** Regaining authenticated control of the Digital Shield account (e.g., via a backup Passkey or verified recovery step) so the user can view account settings or **delete** their account.
- **Encrypted-Data Recovery:** Unwrapping the `Case DEK` to read existing encrypted case notes, URLs, and saved hashes. Account recovery alone **cannot** decrypt case data without the `Offline Recovery Secret` (or another valid DEK wrapper).
