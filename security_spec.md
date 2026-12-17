# JolChhobi Firestore Security Specification

## 1. Data Invariants
- Every document under `/users/{userId}` belongs strictly to the authenticated user whose `request.auth.uid == userId`.
- User profiles contain PII (`email`), so `get` is strictly owner-only and `list` is permanently denied (`allow list: if false`).
- Standard writes (`create`, `update`, `delete`) require a verified authenticated user (`request.auth != null && request.auth.token.email_verified == true`).
- `uid` and `createdAt` are immutable after creation; `createdAt` (on create) and `updatedAt` (on create/update) must equal `request.time`.
- Strict key allowlisting (`hasAll` + `hasOnly` on create; `affectedKeys().hasOnly(...)` on update) blocks shadow fields such as `role`, `isAdmin`, or `isVerified`.

## 2. The "Dirty Dozen" Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated read** of `/users/uid_alice`.
2. **Cross-user PII read**: `uid_bob` attempts `get` on `/users/uid_alice`.
3. **Collection scraping**: `uid_alice` attempts `list` on `/users`.
4. **Unverified email write**: authenticated user with `email_verified: false` creates `/users/uid_unverified`.
5. **Identity spoofing**: `uid_bob` creates `/users/uid_bob` with `uid: "uid_alice"`.
6. **Shadow privilege field**: `uid_alice` creates `/users/uid_alice` with extra field `isAdmin: true`.
7. **Missing required fields**: `uid_alice` creates `/users/uid_alice` without `displayName`.
8. **Oversized string poisoning**: `uid_alice` sets `displayName` to 200 characters (> 80 maxLength).
9. **Path ID poisoning**: write to `/users/invalid..id$with#chars` violating `^[a-zA-Z0-9_\-]+$`.
10. **Client-forged timestamp**: `uid_alice` passes a client timestamp instead of `request.time` for `createdAt`.
11. **Immutable field tampering**: `uid_alice` updates `createdAt` or `uid` on `/users/uid_alice`.
12. **Value poisoning on allowed update key**: `uid_alice` updates `preferredLanguage` to `"fr"` (not in `['en', 'bn']`) or `displayName` to a boolean.
