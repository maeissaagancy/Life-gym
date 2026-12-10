# Security release standard — OWASP Top 10:2025

Reference: https://top10.owasp.org/2025/

This is a required review checklist, not evidence of compliance. Do not mark a control passed until code review and tests produce evidence. Do not change production data or existing business behavior while hardening. Use synthetic accounts and staging for negative tests.

| Category | Required control and verification |
| --- | --- |
| A01 Broken Access Control | Enforce identity, role and resource ownership server-side on every protected operation; deny by default. Test unauthenticated, wrong-role and cross-account requests for reads and writes. |
| A02 Security Misconfiguration | Disable production debug/stack traces, remove default credentials, restrict CORS and network access, validate secure configuration and cookie flags. Test production-like settings. |
| A03 Software Supply Chain Failures | Commit a reviewed lockfile, use frozen installs, review dependency advisories and updates; pin third-party CI actions by full SHA. No automatic merging of upgrades. |
| A04 Cryptographic Failures | HTTPS, secure cookies, Argon2id/bcrypt or a reviewed equivalent password KDF, managed secrets and encryption for sensitive stored credentials. Verify no secrets in logs or client bundles. |
| A05 Injection | Bind database parameters, validate input schemas, encode output, avoid shell interpolation. Test invalid input and injection payloads with synthetic data. |
| A06 Insecure Design | Threat-model workflows; enforce invariants, quotas, idempotency and race-safe transactions on the server. Test concurrent and repeated operations. |
| A07 Authentication Failures | Rate-limit login and recovery, enforce MFA where applicable, rotate/revoke sessions and prevent account enumeration. Test throttling and session expiry. |
| A08 Software or Data Integrity Failures | Verify webhook signatures and replay protection, trusted build provenance, integrity checks for imported artifacts and controlled deployments. |
| A09 Security Logging and Alerting Failures | Structured sanitized security events for denied access, auth failures and privileged changes; alert owners on suspicious activity. Test alert delivery without logging secrets. |
| A10 Mishandling of Exceptional Conditions | Fail closed on auth or dependency errors, use bounded timeouts and safe generic responses, rollback partial writes. Test failure paths. |

Release evidence: per-category findings and file references, negative and positive test results, dependency scan, build, staging smoke tests, backup/rollback plan and explicit release review. Do not merge or deploy untested security changes. Track unresolved risks explicitly.

## Project-specific priority

Member and administrator isolation, barcode replay protection, membership ownership and expiry enforced on the server.
