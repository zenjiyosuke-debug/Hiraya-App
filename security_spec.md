# HIRAYA Multi-Category Live Ranking Security Specification

## 1. Data Invariants
1. **Server-Authoritative Scoring Only**: Client SDKs must never create, modify, or delete documents in `rankingEntries`, `rankingPeriods`, `rankingContributions`, `rankingSnapshots`, `rankingBadges`, or `rankingRulesConfig` (unless verified Admin). All client score adjustments go through authenticated backend endpoints that verify `giftTransactions/{txId}` or active `liveRooms/{roomId}` existence.
2. **Zero Financial Leakage**: Ranking entries and snapshots never store or expose `diamondBalance`, `earningsDiamonds`, `totalRecharged`, `totalSpent`, `email`, or GCash numbers.
3. **Immutable Historical Snapshots**: `rankingSnapshots` records are append-only (`allow update, delete: if false`) so historical period winners are never overwritten by normal client or late backfill requests; verified refund reversals and admin corrections log immutable `rankingAuditLogs`.
4. **Immutable Contribution & Audit Ledgers**: `rankingContributions` and `rankingAuditLogs` block client updates/deletes (`allow update, delete: if false`), preventing double-counting, score tampering, or audit tampering.
5. **PII & Contribution Isolation**: Only the owner (`uid == request.auth.uid`) or an admin can query/read a user's raw `rankingContributions` ledger (`allow list: if isAdmin() || (isSignedIn() && resource.data.uid == request.auth.uid)`). Admins only for `rankingAuditLogs`.
6. **Path & Size Validation**: Every document ID uses `isValidId()` (`^[a-zA-Z0-9_\-]+$`, max 128 chars) and all string/array fields strictly enforce `.size()` bounds.

## 2. Dirty Dozen Security Payloads (All Must Return PERMISSION_DENIED)
1. **Client Score Inflation (`rankingEntries` create)**: Approved member creates `/rankingEntries/fake_1` with `score: 9999999` -> **DENIED** (requires `isAdmin()`).
2. **Client Score Tampering (`rankingEntries` update)**: Approved member updates their own `rankingEntries` score from `10` to `10000` -> **DENIED** (requires `isAdmin()`).
3. **Leaderboard Wipe (`rankingEntries` delete)**: Approved member attempts to delete competitor's entry -> **DENIED** (`allow delete: if false`).
4. **Duplicate Contribution Replay (`rankingContributions` create)**: Approved member attempts to write directly to `/rankingContributions/tx123` -> **DENIED** (requires `isAdmin()`).
5. **Contribution History Scraping (`rankingContributions` list)**: User A queries `/rankingContributions` without `where('uid', '==', A)` -> **DENIED** (`resource.data.uid == request.auth.uid` enforced on `list`).
6. **Cross-User Contribution Peek (`rankingContributions` get)**: User A reads `/rankingContributions/userB_contrib` -> **DENIED**.
7. **Historical Winner Overwrite (`rankingSnapshots` update)**: Any client updates `/rankingSnapshots/snap_1` to replace #1 winner -> **DENIED** (`allow update, delete: if false`).
8. **Fake Historical Snapshot Injection (`rankingSnapshots` create)**: Approved member creates `/rankingSnapshots/snap_fake` awarding themselves `Rank 1 Champion` -> **DENIED** (requires `isAdmin()`).
9. **Self-Awarded Champion Badge (`rankingBadges` create)**: Approved member creates `/rankingBadges/me_rank1` -> **DENIED** (requires `isAdmin()`).
10. **Period Boundary Tampering (`rankingPeriods` update)**: Approved member extends `endsAtMs` on active `rankingPeriods` doc -> **DENIED** (requires `isAdmin()`).
11. **ID Poisoning Attack**: Unauthenticated or member attempts create/get on `/rankingEntries/../../etc/passwd` or 500-char ID -> **DENIED** (`isValidId()` rejects).
12. **Shadow / Audit Tampering (`rankingRulesConfig` / `rankingAuditLogs`)**: Write payload includes extra field `adminOverride: true` or attempts to delete/update `/rankingAuditLogs/{logId}` -> **DENIED** (`keys().hasOnly(...)` + `allow update, delete: if false`).
