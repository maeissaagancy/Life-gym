# Hostinger deployment
Do not replace the existing WordPress site until acceptance checks pass.
1. Back up existing site and database. Export actual source member data securely; do not commit it.
2. Create a separate Node.js application and MySQL database. Apply 001-foundation.sql, 002-auth-challenges.sql, 003-member-identity.sql in order to the new database.
3. Import validated source data and identity keys transactionally; reject duplicates, preserve identifiers, remove legacy password hashes and sandbox OTPs. Do not use demo accounts. Require secure account setup for migrated identities.
4. Configure environment from hostinger.env.example in Hostinger secrets, including HTTPS APP_ORIGIN, SMTP and random OTP secret. Keep GYM_ENTRY_ENABLED=false until verified.
5. Install dependencies, run lint, tests and build, then start with bun run start or npm start on supported Node runtime.
6. On an isolated HTTPS preview verify database health, member setup/login, staff MFA, permissions, membership operations, cross-account denial, PWA and QR single-use. Enable QR only after checks pass.
7. Reconcile source and target counts and verify backup restoration. Switch domain only after acceptance; retain WordPress rollback path.
