# LIFE GYM security specification
Single club only. No SaaS, tenant billing or tenant onboarding. Hostinger Node.js and MySQL.
## Mandatory controls
- Deny by default. Server-derived session identity; never trust client actor IDs.
- Member reads and writes must be scoped to own UID or explicitly authorized dependent relationship. Never return global state, password hashes, OTPs or sessions.
- Staff authorization uses active server-side staff record and explicit permission per operation; no implicit staff-wide access. Staff MFA required before production.
- MySQL has no native PostgreSQL RLS. Use centralized scoped repositories, least privilege database accounts, parameterized queries, foreign keys, unique constraints and transactions. Transitional JSON state is not database-level row isolation; normalize sensitive entities before production or explicitly validate equivalent server-side isolation.
- No localStorage authentication or fallback mutation on network failure.
- Secure HttpOnly SameSite cookies, session revocation, CSRF origin validation, rate limits, password reset via verified email, no plaintext credentials.
- QR expires after 30 seconds; transactionally recheck eligibility and staff permission and prevent replay.
- Audit sensitive staff actions, never log passwords, OTPs or tokens.
- Validate all inputs, encode output, configure CSP after asset inventory, protect uploads and secrets.
## Release gates
Test member A versus member B for read/write, dependent access, forged staff ID, suspended and archived accounts, staff role escalation, revoked sessions, CSRF, duplicate registration, concurrent subscription activation and QR replay. Test actual MySQL integration, not just mocks. Verify backup and restore, migration counts and existing workflows. No deployment until gates pass. Preserve existing design and functions.
