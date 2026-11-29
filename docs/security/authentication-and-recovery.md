# Authentication, Account Recovery & Compromised Device Strategy

In non-consensual intimate image (NCII) cases, the adversary is frequently an **intimate partner, ex-partner, or household member** who may know the survivor's personal details, share access to email accounts, or gain physical access to unlocked devices. Standard consumer authentication and "forgot password" flows are unsafe under this threat model.

> **Status:** All runtime controls below are **`PROPOSED`** (`TASK 001D` design specification).

---

## 1. Threat Evaluation

| Threat Scenario | Risk Analysis | Required Architectural Control |
| --- | --- | --- |
| **Compromised Email** | If an abusive partner controls or monitors the survivor's primary email, email-based magic links, password resets, or security alerts become an account-takeover and surveillance channel. | **Email must never be sufficient to authenticate or decrypt case data.** Recovery email is **off by default**; even if provided, it cannot bypass WebAuthn/TOTP or unwrap the client-held Case DEK. |
| **Shared Household Devices** | Other household members may open the browser, inspect history, or resume an active tab. | Short idle timeouts (<= 15–30 min), explicit **Quick Exit** button (with honest limitations—see Section 4), `Cache-Control: no-store`, and no persistent "Remember me for 30 days" tokens. |
| **Stolen Sessions** | XSS, local malware, or cookie theft could allow session replay from another device. | `HttpOnly`, `Secure`, `SameSite=Strict` opaque session cookies; strict CSP; session binding to coarse client context anomalies; step-up re-auth for exports/deletion. |
| **Lost Passkeys** | Survivors in crisis may lose or replace a phone/hardware key; device-bound passkeys cannot be recovered if lost. | Support registering **multiple Passkeys** plus a mandatory **Offline Recovery Secret** that wraps the `Case DEK` independently of WebAuthn PRF (see [ADR 0002](../decisions/0002-encryption-and-key-management.md)). |
| **Malicious Account Recovery Attempts** | An attacker uses known personal details (name, DOB, email) to trigger account recovery, lock out the survivor, or force data deletion. | No knowledge-based security questions ("mother's maiden name"). Recovery requires cryptographic proof (backup Passkey or Offline Recovery Secret). Failed recovery attempts are rate-limited and do not confirm account existence. |
| **Abusive Partner with Physical Device Access** | An abuser who unlocks the survivor's phone or laptop could open Digital Shield or see notifications/emails. | **No push/email notifications mentioning "Digital Shield" or "NCII" by default.** Require biometric/PIN user-verification (`userVerification: "required"`) on WebAuthn Passkeys, short idle lock, and instant **Terminate All Sessions** control. |

---

## 2. Recommended Survivor-Sensitive Authentication & Recovery Strategy

Per [ADR 0002](../decisions/0002-encryption-and-key-management.md), authentication and encryption-key unlocking are **decoupled** so browser/OS differences in WebAuthn PRF support never break security or lock out users:

1. **Primary Authentication: Passkeys (WebAuthn / FIDO2) with User Verification**
   - WebAuthn proves identity to the server (`userVerification: "required"`).
   - Where the browser, OS, and authenticator support the **WebAuthn PRF extension**, PRF output may additionally unwrap the `Case DEK` seamlessly.
   - Where PRF is **not** supported, WebAuthn still handles authentication while `Case DEK` unlocking automatically falls back to the user's **Encryption Passphrase**.
2. **Optional Auth Fallback (Where Passkeys Are Unavailable):**
   - Pseudonymous username/handle + strong passphrase (Argon2id) + **mandatory TOTP authenticator app** (never SMS OTP, due to SIM-swap and shared-bill risks).
3. **Account Recovery vs. Encrypted-Data Recovery:**
   - **Account Recovery** restores server authentication access (via backup Passkey or verified recovery flow) so the user can manage or delete their account.
   - **Encrypted-Data Recovery** unwraps the `Case DEK` using the **Offline Recovery Secret** generated at setup. Account recovery alone **cannot** decrypt case payloads without a valid `Case DEK` wrapper.
   - **Recovery-Abuse Prevention:** Recovery endpoints enforce strict IP/account rate limiting, exponential backoff, and uniform responses so attackers cannot probe whether an account exists or brute-force recovery secrets.

---

## 3. Safe-Session Termination & Notification Privacy

- **Global Session Revocation ("Sign Out All Devices"):**
  - Available in account settings and triggered automatically on passkey/passphrase reset, suspicious session anomaly, or account deletion.
- **Notification Privacy:**
  - Digital Shield sends **zero** unsolicited emails, SMS messages, or browser push notifications by default.
  - If a user explicitly opts into an inactivity warning email, the subject and body must use neutral, discreet language that does not reveal NCII case details.

---

## 4. Quick Exit: Realistic Mitigations & Limitations

Digital Shield provides an `Esc` shortcut and prominent **Quick Exit** button that:
1. Zeros in-memory `Case DEK`s and decrypted UI state in the active tab.
2. Clears `sessionStorage` and temporary worker buffers.
3. Fires a best-effort background `POST /auth/logout` (`keepalive: true`) to revoke the server session.
4. Replaces the *current* browser history entry (`window.location.replace(...)`) to a neutral public page.

**Explicit Limitations (What Quick Exit Cannot Do):**
- **Cannot erase full browser history:** `window.location.replace()` only replaces the current entry; earlier visits in the browser's history database remain unless the user uses Private/Incognito mode or clears history manually.
- **Cannot protect against browser extensions:** Extensions with host permissions can still read DOM text or record visited URLs before Quick Exit is pressed.
- **Cannot remove operating-system traces:** OS memory swap, hibernation files, screenshots, or downloaded reporting packets remain outside the browser's control.
- **Cannot guarantee concealment on shared devices:** A determined person with physical/admin access to a shared OS account may still see DNS/router logs, browser history, or downloaded files.
