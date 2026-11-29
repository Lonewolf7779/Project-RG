# Contributing to Digital Shield

Thank you for contributing to Digital Shield. Because this platform supports survivors of non-consensual intimate image distribution, every change is held to high standards of security, privacy, reliability, and accessibility.

## Core Rules for Contributors

1. **No Real Intimate Media or Personal Data:** Never commit, upload, or reference real intimate images, victim names, contact details, or live case data in code, tests, fixtures, or documentation. Use synthetic data only.
2. **No Secrets in Source Control:** Never commit credentials, tokens, private keys, or environment-specific secrets.
3. **Respect Privacy Boundaries:** Do not add telemetry, analytics, or logging that captures URLs, case notes, perceptual hashes, or user identifiers in plaintext.
4. **No Unapproved Dependencies:** New runtime or build dependencies require license, security, and maintenance review before introduction.
5. **Accessibility First:** UI changes must target WCAG 2.2 AA compliance (keyboard navigation, screen reader semantics, contrast, and trauma-informed clear language).

## Development Workflow

1. Review the relevant ADR and requirements in `docs/` before proposing architectural changes.
2. Keep changes scoped to a single concern; avoid unnecessary microservices or speculative abstractions.
3. Ensure all applicable release gates in [docs/operations/production-readiness.md](docs/operations/production-readiness.md) are addressed in your pull request.
4. Follow `.editorconfig` formatting conventions.

## Security & Privacy Review

Changes touching authentication, authorization, cryptography, perceptual hashing, data retention, deletion, or reporting workflows require explicit security and privacy review before merge.
