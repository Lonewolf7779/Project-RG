# Security Policy

Digital Shield is a security- and privacy-critical platform handling sensitive survivor case workflows. All contributors and researchers must follow strict confidentiality and responsible disclosure practices.

## Supported Versions

This repository is currently in the **Foundation Phase** (architecture and specification only; no production releases exist yet).

| Version | Supported |
| --- | --- |
| Foundation (`0.0.x`) | Documentation & design review only |

## Reporting a Vulnerability

**Do not open public GitHub issues for security or privacy vulnerabilities.**

Once a dedicated security contact and PGP key are provisioned prior to staging/production deployment, vulnerability reports must be submitted through the private security disclosure channel (e.g., GitHub Private Vulnerability Reporting or `security@<domain>`).

When reporting a vulnerability, please include:
- A clear description of the issue and affected component.
- Steps to reproduce using **synthetic, non-sensitive test data only**.
- Potential impact on survivor safety, privacy, or case isolation.

## Strict Data Handling Rules for Researchers & Contributors

1. **Never** use real intimate media, real survivor identities, or real case records in bug reports, tests, screenshots, or logs.
2. **Never** attempt to enumerate or probe live user cases or hash registries.
3. **Never** commit secrets, API keys, certificates, or production configuration values to source control.

## Security Design Baseline

Digital Shield is designed against OWASP ASVS 5.0, Microsoft SDL, and NIST SSDF. See [docs/security/threat-model.md](docs/security/threat-model.md) and [docs/security/security-requirements.md](docs/security/security-requirements.md) for required controls and verification gates.
