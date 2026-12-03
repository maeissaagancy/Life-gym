# LIFE GYM Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Default Deny**: All unmatched paths are strictly denied (`allow read, write: if false;`).
2. **Verified Identity**: All mutations require `request.auth != null` and `request.auth.token.email_verified == true`.
3. **PII Isolation**: `customer_profiles/{profileId}` contains sensitive Saudi National ID (`nationalId`), phone (`phone`), email, and birth date. Read access (`get`/`list`) is strictly restricted to the document owner (`request.auth.uid == profileId` / `resource.data.uid == request.auth.uid`) or a verified Admin.
4. **Child Data Protection**: `customer_dependents/{dependentId}` can only be read or created by the verified `guardianUid` (`incoming().guardianUid == request.auth.uid`) or a verified Admin (`isAdmin()`).
5. **Immutable Ownership & Timestamps**: `uid`, `guardianUid`, `requesterUid`, and `createdAt` cannot be modified after creation (`incoming().createdAt == existing().createdAt`).
6. **Terminal State Locking**: Once a `subscription_requests` document reaches `requestStatus == 'approved'` or `requestStatus == 'rejected'`, non-admin users cannot mutate it.

## 2. The "Dirty Dozen" Payloads (Designed to return `PERMISSION_DENIED`)
1. **Shadow Field Injection on Profile Create**: Adding `"isAdmin": true` to `customer_profiles/{uid}` creation payload.
2. **Unverified Email Spoof**: Calling write as `reflectagencyksa@gmail.com` with `email_verified: false`.
3. **Cross-User PII Read**: Authenticated user `user_A` attempting `get` on `/customer_profiles/user_B`.
4. **Blanket List Scraping on Profiles**: Authenticated user executing un-filtered `list` on `/customer_profiles`.
5. **Invalid Saudi National ID Format**: Creating a profile with `nationalId: "9999999999"` (does not start with 1 or 2).
6. **Invalid Saudi Phone Format**: Creating a profile with `phone: "0554155728"` instead of E.164 `+966554155728`.
7. **Orphan/Spoofed Guardian on Child Create**: User `user_A` creating a dependent with `guardianUid: "user_B"`.
8. **ID Poisoning Attack**: Document ID exceeding 128 characters or containing special characters (`../admin`).
9. **Self-Approving Subscription Request**: Regular customer updating `subscription_requests/{id}` with `requestStatus: "approved"` or `paymentStatus: "verified"`.
10. **Terminal State Re-opening**: Regular customer attempting to update a `cancelled` or `approved` subscription request.
11. **Timestamp Forgery on Create**: Creating a `customer_profiles` document where `createdAt` does not match `request.time`.
12. **Unauthorized CMS Mutation**: Non-admin user attempting to update `/website_config/main`.
