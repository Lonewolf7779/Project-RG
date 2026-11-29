# `packages/contracts` — Versioned API & Data Contracts

Versioned OpenAPI 3.1 and JSON Schema (Draft 2020-12) contracts shared between `apps/web` and `apps/api`.

## Contents

- `openapi/v1/digital-shield.openapi.yaml` — OpenAPI 3.1.0 specification for `/api/v1`.
- `schemas/v1/case-create.schema.json` — Client-encrypted case creation request.
- `schemas/v1/case-status.schema.json` — Pseudonymous case status metadata.
- `schemas/v1/consent-record.schema.json` — Granular consent grant/withdrawal record.
- `schemas/v1/fingerprint-metadata.schema.json` — Client-encrypted PDQ/SHA-256 fingerprint metadata.
- `schemas/v1/deletion-request.schema.json` — Idempotent deletion request & layered state-machine status.
- `schemas/v1/error-response.schema.json` — RFC 9457 non-leaking error contract.

## Invariants

1. **Zero Raw Media:** No schema permits raw intimate image/video bytes or base64 media payloads.
2. **Strict Schema Boundaries:** Every object schema sets `additionalProperties: false`.
3. **Forward Versioning:** All schemas include `schema_version` (`"1.0"`) and live under `v1/` namespaces.
