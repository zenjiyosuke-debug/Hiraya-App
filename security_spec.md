# HIRAYA Economy, Daily Tasks, Heat Score & Live Ranking Security Specification

## 1. Data Invariants
1. **Server-Authoritative Balances & Ledger Only**: Client SDKs must never update `wallets` or create/update/delete `walletTransactions`, `giftTransactions`, or `userMissions`. All diamond spends, bean earnings, mission claims, withdrawals, and admin adjustments execute atomically on the server via verified Firebase ID token endpoints.
2. **Server-Authoritative Leaderboards & Historical Snapshots**: Client SDKs cannot create, modify, or delete documents in `rankingEntries`, `rankingPeriods`, `rankingContributions`, `rankingSnapshots`, `rankingBadges`, `rankingRulesConfig`, or `rankingAuditLogs` (`allow create, update, delete: if false` across client rules).
3. **Locked Room Heat Score, Diamond Score & Daily Tasks**: `liveRooms/{roomId}.heat_score`, `diamondScore`, `heartCount`, and `liveRooms/{roomId}/daily_tasks/{dateKey}` (plus `givers`, `guests`, and `claims` subcollections) cannot be incremented or spoofed by clients (`heat_score == 0`, `diamondScore == 0`, `heartCount == 0` on room create; locked on client update; `daily_tasks/**` `allow write: if false`).
4. **Zero Financial Leakage**: Ranking entries, daily task aggregates, and snapshots never store or expose `diamondBalance`, `earningsDiamonds`, `totalRecharged`, `totalSpent`, `email`, or GCash numbers. `wallets/{uid}` `get` is restricted to owner or admin.
5. **Immutable Historical Snapshots & Contributions**: `rankingSnapshots`, `rankingContributions`, and `rankingAuditLogs` prohibit updates/deletes (`allow update, delete: if false`). Only the owner (`uid == request.auth.uid`) or an admin can query/read a user's `rankingContributions`.
6. **Path & Size Validation**: Every document ID uses `isValidId()` (`^[a-zA-Z0-9_\-]+$`, max 128 chars) and all string/array fields strictly enforce `.size()` bounds.

## 2. Dirty Dozen Security Payloads (All Must Return PERMISSION_DENIED)
1. **Client Score Inflation (`rankingEntries` create)**: Approved member or compromised token creates `/rankingEntries/fake_1` with `score: 9999999` -> **DENIED** (`allow create: if false`).
2. **Client Score Tampering (`rankingEntries` update)**: Client updates `/rankingEntries/{id}` score from `10` to `10000` -> **DENIED** (`allow update: if false`).
3. **Leaderboard Wipe (`rankingEntries` delete)**: Client attempts to delete competitor's entry -> **DENIED** (`allow delete: if false`).
4. **Wallet Balance Spoofing (`wallets` update)**: Client directly updates `/wallets/{uid}` setting `diamondBalance: 999999` or `earningsDiamonds: 999999` -> **DENIED** (`allow update: if false`).
5. **Fake Gift Injection (`giftTransactions` create)**: Client directly creates `/giftTransactions/fake_tx` to mint creator beans -> **DENIED** (`allow create: if false`).
6. **Heat Score & Diamond Score Spoofing (`liveRooms` update)**: Host or viewer updates `heat_score: 99999`, `diamondScore: 99999`, or `heartCount: 500` on `/liveRooms/{roomId}` -> **DENIED** (fields blocked from client `affectedKeys().hasOnly(...)`).
7. **Daily Task Progress Tampering (`daily_tasks` write)**: Host or viewer creates/updates `/liveRooms/{roomId}/daily_tasks/2026-11-28` setting `beans_received: 500` or deleting `claims/{uid}` -> **DENIED** (`allow create, update, delete: if false`).
8. **Fake Historical Snapshot Injection (`rankingSnapshots` create/update)**: Client creates or overwrites `/rankingSnapshots/snap_1` -> **DENIED** (`allow create, update, delete: if false`).
9. **Self-Awarded Champion Badge (`rankingBadges` create)**: Client creates `/rankingBadges/me_rank1` -> **DENIED** (`allow create, update, delete: if false`).
10. **Period Boundary Tampering (`rankingPeriods` update)**: Client extends `endsAtMs` on active `rankingPeriods` doc -> **DENIED** (`allow create, update, delete: if false`).
11. **ID Poisoning Attack**: Unauthenticated or member attempts create/get on `/rankingEntries/../../etc/passwd` or 500-char ID -> **DENIED** (`isValidId()` rejects).
12. **PK Score Tampering (`pkBattles` update)**: Viewer or host updates `challengerScore` / `opponentScore` on active `/pkBattles/{id}` -> **DENIED** (score fields restricted to server atomic gift transaction).

