# API Contracts Architecture

This document explains the design and versioning strategy for Digital Shield's interface contracts in `packages/contracts/`.

> **Status:** `v1` draft contracts established in `TASK 002`. No API server is implemented or deployed yet.

---

## 1. Versioning Strategy

- **URI Path Versioning:** All endpoints are scoped under `/api/v1` in `openapi/v1/digital-shield.openapi.yaml`. Breaking changes require a `/api/v2` namespace and a new `schemas/v2/` directory.
- **Payload Schema Versioning:** Every request and response object includes a required `schema_version` field (currently `"1.0"`) so clients and servers can validate contract compatibility explicitly.

## 2. Privacy & Security Invariants Enforced by Contracts

1. **Zero Raw Media:** `case-create.schema.json` and `fingerprint-metadata.schema.json` accept only client-encrypted `AES-256-GCM` ciphertext blobs and metadata—never raw images, thumbnails, or pixel buffers.
2. **Encrypted Perceptual Hashes:** Per `fingerprint-metadata.schema.json`, PDQ and SHA-256 digests are wrapped inside `encrypted_digest_payload` (ciphertext) rather than sent as plaintext strings, preventing server-side plaintext hash accumulation in Phase 1.
3. **Mandatory Pre-Hashing Adult Eligibility Flag:** `case-create.schema.json` requires `adult_eligibility_confirmed: true` (`const: true`), enforcing the minor-safety boundary at the contract layer.
4. **Strict Field Rejection:** Every schema sets `additionalProperties: false` to align with FastAPI/Pydantic `extra="forbid"` and prevent unvalidated property injection.
5. **Non-Leaking Errors:** `error-response.schema.json` follows RFC 9457 (`application/problem+json`) with allowlisted `error_code`, `request_id`, and safe `detail` fields—never stack traces, SQL errors, or PII.
6. **Layered Deletion Representation:** `deletion-request.schema.json` distinguishes `target_type` (`case`, `fingerprint`, `account`), tracks `idempotency_key`, and separates internal state-machine stages from `user_visible_status` and `residual_scope_notice`.
