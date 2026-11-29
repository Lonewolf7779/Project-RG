# Privacy-Sensitive Browser Behavior Analysis

Because Digital Shield performs sensitive case viewing, local media hashing, and reporting packet assembly inside the user's browser, browser-layer artifacts can expose a survivor on shared or monitored devices. This document evaluates 10 browser risk areas and distinguishes what Digital Shield **can mitigate** from what it **cannot fully control**.

> **Status:** All web security headers and client-side controls below are **PROPOSED** (`TASK 001C` design specification).

---

## 1. Risk Evaluation Matrix

| # | Browser Risk Area | What Digital Shield Can Mitigate | What Digital Shield Cannot Fully Control |
| --- | --- | --- | --- |
| 1 | **Browser Caching** | Serve all authenticated pages, API responses, and JS/WASM data endpoints with `Cache-Control: no-store, private, max-age=0`, `Pragma: no-cache`, and `Expires: 0`. Never embed case data in SSR HTML. | OS-level disk swap/hibernation files or browser memory snapshots if the device is seized while the tab is open. |
| 2 | **Local Storage (`localStorage` / `IndexedDB`)** | **Never store plaintext case notes, URLs, hashes, or raw media in `localStorage`, `sessionStorage`, or `IndexedDB`.** Keep decrypted Case DEKs and case payloads strictly in ephemeral JS/Worker memory; clear storage on logout/Quick Exit. | Forensic recovery of unencrypted OS swap if the browser process writes memory pages to disk. |
| 3 | **Service Workers** | **Do not register an offline caching Service Worker** for authenticated case routes, preventing stale case data or scripts from persisting in Cache Storage. | User-installed PWA wrappers or enterprise/school proxy caches outside the origin. |
| 4 | **Browser History** | Avoid sensitive terms in URL paths, query parameters, and `<title>` tags (use neutral titles and opaque UUIDs/routes); use `window.location.replace()` on Quick Exit to replace only the *current* tab history entry. | **Cannot delete prior browser history entries** in the browser's history database (unless the user uses Private/Incognito mode or clears history manually). Digital Shield will display a plain-language tip recommending Private/Incognito browsing on shared devices. |
| 5 | **Referrer Leakage** | Enforce `Referrer-Policy: no-referrer` on all responses and `rel="noopener noreferrer"` on all external referral links (e.g., StopNCII, NCMEC, platform forms) so external sites never see internal Digital Shield URLs. | Browser extensions or network-level TLS-inspecting proxies that observe outbound DNS/SNI connections. |
| 6 | **Third-Party Scripts** | **Zero third-party scripts, analytics, tag managers, fonts CDN, or ad/error SDKs** on Digital Shield. Self-host all static assets and WASM binaries. | Scripts injected locally by malicious browser extensions or ISP/corporate MITM proxies. |
| 7 | **Content Security Policy (CSP)** | Enforce strict CSP: `default-src 'self'`, `script-src 'self'` (plus `'wasm-unsafe-eval'` only if required by WASM PDQ and verified during Phase 1A), `connect-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`, `base-uri 'self'`, `form-action 'self'`. | CSP cannot block privileged browser extensions that inject into page context or read DOM via extension APIs. |
| 8 | **Downloaded Reporting Packets** | Assemble packets client-side, warn the user clearly before download that the file will be saved in plaintext to their device's Downloads folder, and provide guidance on deleting or securing the file after submission. | Once downloaded, Digital Shield has zero control over OS Downloads folders, cloud-synced Desktop/Documents folders (OneDrive/iCloud/Google Drive), or printer spoolers. |
| 9 | **Browser Extensions** | Minimize DOM exposure of raw secrets, keep raw media inside an isolated Web Worker (never rendered in main DOM unless user previews), and avoid unnecessary form-field autofill attributes (`autocomplete="off"` on sensitive inputs). | Malicious or overly broad browser extensions (e.g., grammar checkers, password managers, screen recorders) with host permissions can read DOM text and intercept inputs. |
| 10 | **Shared-Device Privacy** | Provide **Quick Exit** (best-effort in-memory/session clearing + current-entry redirect), short idle lock (<= 15–30 min), neutral page titles/favicons, and clear onboarding guidance on Private/Incognito mode. | **Cannot guarantee concealment on shared devices:** physical shoulder-surfing, keyloggers, OS-level traces (swap/hibernation), browser extensions, router/ISP logs, or parental/partner monitoring software (stalkerware) remain outside website control. |

---

## 2. Mandatory User Safety Guidance (UX Requirement)

Before a survivor creates a case or downloads a reporting packet, the UI must provide concise, non-alarmist safety notices explaining:
1. Using a **Private / Incognito window** prevents browser history from recording the visit on shared devices.
2. **Browser extensions** (such as grammar tools or cloud-sync extensions) can read text typed into web pages.
3. **Downloaded reporting packets** remain on the device (and potentially cloud-synced folders) until manually deleted by the user.
