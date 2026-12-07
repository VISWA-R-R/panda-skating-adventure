# Security Specification — Panda Glide

## 1. Data Invariants
1. **Owner Isolation**: A `profiles/{uid}` document can only be read, created, or updated by the verified authenticated user matching `uid` (`request.auth.uid == uid` and `request.auth.token.email_verified == true`). No user may list all profiles.
2. **PII Isolation**: `leaderboard/{uid}` stores only public gaming handle (`displayName`), `highScore`, `bestDistance`, `equippedSled`, and `updatedAt`. Email addresses, auth metadata, and currency balances are never exposed on the leaderboard.
3. **Immutable Ownership & Timestamps**: `uid` and `createdAt` cannot change after creation; `createdAt` must equal `request.time` on creation and `updatedAt` must equal `request.time` on every write.
4. **Monotonic Progression & Anti-Tamper Bounds**:
   - `highScore`, `bestDistance`, `totalRuns`, `magnetLevel`, `shieldLevel`, `multiplierLevel` cannot decrease.
   - Upgrade levels are bounded `0..5` and can increase by at most `+1` per shop action.
   - Single-update coin gain is capped at `50000`, diamond gain at `100`, and mystery box gain at `10`.
   - `runs/{runId}` documents are immutable (`update` and `delete` forbidden) and strictly bounded in score, distance, and currency yield.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Identity Spoofing on Profile Create**: Create `/profiles/victimUid` as `attackerUid` with `uid: "victimUid"`. Expected: `PERMISSION_DENIED`.
2. **Unverified Email Write**: Attempt write with `request.auth.token.email_verified == false`. Expected: `PERMISSION_DENIED`.
3. **Shadow Field Injection**: Include `"isAdmin": true` or `"godMode": true` in profile update. Expected: `PERMISSION_DENIED` (`hasOnly` rejection).
4. **ID Poisoning**: Write to `/runs/${'a'.repeat(200)}` or `/runs/bad$id`. Expected: `PERMISSION_DENIED` (`isValidId` failure).
5. **Negative Currency / Overflow**: Update `coins: -500` or `coins: 999999999`. Expected: `PERMISSION_DENIED`.
6. **Infinite Currency Jump**: Update `coins` from `100` to `1000000` in one step. Expected: `PERMISSION_DENIED`.
7. **Score Decrement / Tampered High Score**: Lower `highScore` or jump `highScore` past `50000000`. Expected: `PERMISSION_DENIED`.
8. **Upgrade Bypass**: Jump `magnetLevel` directly from `0` to `5` in a single update. Expected: `PERMISSION_DENIED`.
9. **Unbounded Array Exhaustion**: Submit `unlockedItems` with 30+ items or non-string entries. Expected: `PERMISSION_DENIED`.
10. **Client Timestamp Forgery**: Submit `updatedAt` with a client `Date` instead of `request.time`. Expected: `PERMISSION_DENIED`.
11. **Mutating Historical Run**: Attempt `update` or `delete` on `/runs/{runId}`. Expected: `PERMISSION_DENIED`.
12. **Unscoped Run List Scraping**: Query `/runs` without `where('uid', '==', request.auth.uid)`. Expected: `PERMISSION_DENIED`.
