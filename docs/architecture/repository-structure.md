# Repository Structure

This document defines the directory layout and module ownership boundaries for Digital Shield.

```text
digital-shield/
├── .github/                  # PR templates and future CI/CD verification workflows
├── apps/
│   ├── web/                  # Next.js + TypeScript frontend (WCAG 2.2 AA, client crypto/hashing)
│   └── api/                  # Python + FastAPI modular monolith backend
├── packages/
│   ├── contracts/            # Shared OpenAPI / JSON Schema / DTO definitions
│   └── hashing/              # Browser-side Web Crypto & Meta PDQ WebAssembly evaluation
├── docs/
│   ├── architecture/         # System overview, roadmap, technology evaluation, repo layout
│   ├── decisions/            # Architecture Decision Records (ADRs)
│   ├── operations/           # SRE objectives, SLOs, production readiness release gates
│   ├── privacy/              # Data minimization, consent boundaries, retention & deletion
│   └── security/             # Threat model and ASVS-aligned security requirements
├── infrastructure/           # Cloud-neutral container & IaC definitions (future Azure option)
├── scripts/                  # Local lint, secret-scan, and verification utilities
├── tests/                    # Cross-system E2E, security, privacy, and accessibility tests
├── .editorconfig             # Consistent formatting across TypeScript, Python, and Markdown
├── .gitignore                # Excludes secrets, local DBs, build artifacts, and media fixtures
├── CONTRIBUTING.md           # Contributor rules (synthetic data only, security/privacy checks)
├── README.md                 # Project mission, principles, and documentation index
└── SECURITY.md               # Vulnerability disclosure policy and researcher rules
```

## Module Dependency Rules

1. **`apps/web`** may depend on `packages/contracts` and `packages/hashing`. It must never import directly from `apps/api`.
2. **`apps/api`** may depend on `packages/contracts` (schema alignment) and must enforce strict internal boundaries between its domain modules (`auth`, `cases`, `consent`, `hashing_registry`, `reporting`, `audit`).
3. **`packages/hashing`** must remain browser-compatible and zero-network: it must never make outbound HTTP requests or transmit raw media bytes.
4. **`tests/`** must never contain real intimate media, real PII, or production credentials.
5. **No Empty Placeholders:** Directories without implementation code contain a `README.md` documenting their boundary until implementation begins in subsequent tasks.
