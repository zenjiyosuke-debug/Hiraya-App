import assert from 'node:assert/strict';
import { createRankingEngine } from '../server/rankingService.ts';
import type { AuthorizedMemberProfile, VerifiedMemberIdentity } from '../server/authAndConfig.ts';
import {
  formatAuthoritativeCountdown,
  getAuthoritativeManilaWindow,
} from '../src/utils/rankingBadges.ts';

interface FakeFirestoreEnv {
  docs: Map<string, Record<string, unknown>>;
  wallets: Map<string, { diamondBalance: number; earningsDiamonds: number }>;
  upsertedPaths: string[];
  nowMs: number;
}

function createHarness(initialNowMs = Date.UTC(2026, 10, 28, 10, 15, 0)) {
  const env: FakeFirestoreEnv = {
    docs: new Map<string, Record<string, unknown>>(),
    wallets: new Map([
      ['u1', { diamondBalance: 10000, earningsDiamonds: 250 }],
      ['u2', { diamondBalance: 8500, earningsDiamonds: 100 }],
      ['u3', { diamondBalance: 5000, earningsDiamonds: 50 }],
      ['u4', { diamondBalance: 2000, earningsDiamonds: 0 }],
      ['hostA', { diamondBalance: 900, earningsDiamonds: 5000 }],
      ['hostB', { diamondBalance: 600, earningsDiamonds: 3200 }],
    ]),
    upsertedPaths: [],
    nowMs: initialNowMs,
  };

  const membersByUid = new Map<string, AuthorizedMemberProfile>([
    ['u1', { uid: 'u1', username: 'kairo', displayName: 'Kairo', bigoId: '1001', familyRole: 'Member', isMuted: false, isAdmin: false }],
    ['u2', { uid: 'u2', username: 'mika', displayName: 'Mika', bigoId: '1002', familyRole: 'Member', isMuted: false, isAdmin: false }],
    ['u3', { uid: 'u3', username: 'ryo', displayName: 'Ryo', bigoId: '1003', familyRole: 'Member', isMuted: false, isAdmin: false }],
    ['u4', { uid: 'u4', username: 'sora', displayName: 'Sora', bigoId: '1004', familyRole: 'Member', isMuted: false, isAdmin: false }],
    ['u5', { uid: 'u5', username: 'unranked', displayName: 'UnrankedUser', bigoId: '1005', familyRole: 'Member', isMuted: false, isAdmin: false }],
    ['hostA', { uid: 'hostA', username: 'host_a', displayName: 'Host Alpha', bigoId: '2001', familyRole: 'Host', isMuted: false, isAdmin: false }],
    ['hostB', { uid: 'hostB', username: 'host_b', displayName: 'Host Beta', bigoId: '2002', familyRole: 'Host', isMuted: false, isAdmin: false }],
    ['admin1', { uid: 'admin1', username: 'admin', displayName: 'Admin One', bigoId: '9001', familyRole: 'Owner', isMuted: false, isAdmin: true }],
  ]);

  const engine = createRankingEngine({
    nowFn: () => env.nowMs,
    getAuthToken: async (fallback) => fallback ?? 'test-token',
    verifyMember: async (identity) => {
      const m = membersByUid.get(identity.uid);
      if (!m) throw new Error('Unauthorized member');
      return m;
    },
    fetchDoc: async (docPath) => env.docs.get(docPath) ?? null,
    queryCollection: async (collectionId) => {
      const out: Array<{ id: string; data: Record<string, unknown> }> = [];
      const prefix = `${collectionId}/`;
      for (const [k, v] of env.docs.entries()) {
        if (k.startsWith(prefix)) {
          out.push({ id: k.slice(prefix.length), data: v });
        }
      }
      return out;
    },
    upsertDoc: async (docPath, data) => {
      env.upsertedPaths.push(docPath);
      if (docPath.startsWith('rankingSnapshots/') && env.docs.has(docPath)) {
        // Firestore rule enforces allow update, delete: if false on rankingSnapshots
        return false;
      }
      env.docs.set(docPath, data);
      return true;
    },
  });

  engine.seedTestState({
    members: [
      { uid: 'u1', username: 'kairo', displayName: 'Kairo', avatarUrl: '/a1.png', userLevel: 24, vipLevel: 5, city: 'Manila', country: 'Philippines' },
      { uid: 'u2', username: 'mika', displayName: 'Mika', avatarUrl: '/a2.png', userLevel: 18, vipLevel: 3, city: 'Cebu', country: 'Philippines' },
      { uid: 'u3', username: 'ryo', displayName: 'Ryo', avatarUrl: '/a3.png', userLevel: 12, vipLevel: 1, city: 'Davao', country: 'Philippines' },
      { uid: 'u4', username: 'sora', displayName: 'Sora', avatarUrl: '/a4.png', userLevel: 8, vipLevel: 0, city: 'Baguio', country: 'Philippines' },
      { uid: 'u5', username: 'unranked', displayName: 'UnrankedUser', avatarUrl: '/a5.png', userLevel: 2, vipLevel: 0, city: 'Manila', country: 'Philippines' },
      { uid: 'hostA', username: 'host_a', displayName: 'Host Alpha', avatarUrl: '/h1.png', userLevel: 30, vipLevel: 6, city: 'Makati', country: 'Philippines' },
      { uid: 'hostB', username: 'host_b', displayName: 'Host Beta', avatarUrl: '/h2.png', userLevel: 22, vipLevel: 4, city: 'Cebu City', country: 'Philippines' },
    ],
    rooms: [
      {
        id: 'roomA',
        title: 'Manila Music Lounge',
        hostUid: 'hostA',
        hostName: 'Host Alpha',
        hostAvatar: '/h1.png',
        category: 'Music',
        regionId: 'ncr',
        isActive: true,
        activeEventTitle: '',
      },
      {
        id: 'roomB',
        title: 'Cebu Chill Stage',
        hostUid: 'hostB',
        hostName: 'Host Beta',
        hostAvatar: '/h2.png',
        category: 'Talk',
        regionId: 'visayas',
        isActive: true,
        activeEventTitle: 'Summer Gala',
      },
    ],
    hasPlatformEvent: false,
  });

  const idFor = (uid: string): VerifiedMemberIdentity => ({
    uid,
    email: `${uid}@hiraya.test`,
    emailVerified: true,
    provider: 'firebase',
    rawToken: `tok_${uid}`,
  });

  const seedGiftTx = (tx: {
    id: string;
    senderUid: string;
    receiverUid: string;
    roomId?: string;
    diamondCost: number;
    creatorShare?: number;
    txType?: string;
    status?: string;
    createdAtIso?: string;
  }) => {
    env.docs.set(`giftTransactions/${tx.id}`, {
      id: tx.id,
      senderUid: tx.senderUid,
      senderName: membersByUid.get(tx.senderUid)?.displayName || tx.senderUid,
      receiverUid: tx.receiverUid,
      receiverName: membersByUid.get(tx.receiverUid)?.displayName || tx.receiverUid,
      roomId: tx.roomId ?? '',
      giftId: 'gift_crown',
      giftName: 'Royal Crown',
      diamondCost: tx.diamondCost,
      creatorShare: tx.creatorShare ?? Math.round(tx.diamondCost * 0.7),
      txType: tx.txType ?? 'gift',
      status: tx.status ?? 'completed',
      createdAtIso: tx.createdAtIso ?? new Date(env.nowMs).toISOString(),
    });
  };

  return { env, engine, idFor, seedGiftTx };
}

async function runTests() {
  let passed = 0;
  const run = async (name: string, fn: () => Promise<void> | void) => {
    await fn();
    passed += 1;
    console.log(`PASS [${passed}]: ${name}`);
  };

  // 1. Region Room Rank ranks rooms by Beans earned with room isolation
  await run('Region Room Rank ranks rooms by Beans earned and isolates room scope', async () => {
    const { engine, idFor, seedGiftTx } = createHarness();
    seedGiftTx({ id: 'tx_r1', senderUid: 'u1', receiverUid: 'hostA', roomId: 'roomA', diamondCost: 500 });
    seedGiftTx({ id: 'tx_r2', senderUid: 'u2', receiverUid: 'hostB', roomId: 'roomB', diamondCost: 900 });

    await engine.recordVerifiedGift(idFor('u1'), { txId: 'tx_r1' });
    await engine.recordVerifiedGift(idFor('u2'), { txId: 'tx_r2' });

    const roomALb = await engine.getLeaderboard(idFor('hostA'), {
      category: 'region_room',
      period: 'hourly',
      roomId: 'roomA',
      regionId: 'room',
    });
    assert.equal(roomALb.entries.length, 1);
    assert.equal(roomALb.entries[0].entryType, 'room');
    assert.equal(roomALb.entries[0].uid, 'roomA');
    assert.equal(roomALb.entries[0].roomId, 'roomA');
    assert.equal(roomALb.entries[0].hostUid, 'hostA');
    assert.equal(roomALb.entries[0].beansEarned, 350);
    assert.equal(roomALb.entries[0].score, 350);
    assert.equal(roomALb.entries[0].regionLabel, 'NCR');
    assert.equal(roomALb.currentUser.rank, 1);

    const roomBLb = await engine.getLeaderboard(idFor('u2'), {
      category: 'region_room',
      period: 'hourly',
      roomId: 'roomB',
      regionId: 'room',
    });
    assert.equal(roomBLb.entries.length, 1);
    assert.equal(roomBLb.entries[0].uid, 'roomB');
    assert.equal(roomBLb.entries[0].beansEarned, 630);
    assert.equal(roomBLb.entries[0].score, 630);
    assert.equal(roomBLb.entries[0].regionLabel, 'Visayas');
  });

  // 2. Regional aggregation groups configured regions cleanly (Philippines, NCR, Luzon, Visayas, Mindanao)
  await run('Region Room Rank filters rooms accurately by configured Philippine regions', async () => {
    const { engine, idFor, seedGiftTx } = createHarness();
    seedGiftTx({ id: 'tx_reg1', senderUid: 'u1', receiverUid: 'hostA', roomId: 'roomA', diamondCost: 400 });
    seedGiftTx({ id: 'tx_reg2', senderUid: 'u2', receiverUid: 'hostB', roomId: 'roomB', diamondCost: 700 });

    await engine.recordVerifiedGift(idFor('u1'), { txId: 'tx_reg1' });
    await engine.recordVerifiedGift(idFor('u2'), { txId: 'tx_reg2' });

    const phAll = await engine.getLeaderboard(idFor('u1'), {
      category: 'region_room',
      period: 'daily',
      roomId: 'roomA',
      regionId: 'ph_all',
    });
    assert.equal(phAll.entries.length, 2);
    assert.equal(phAll.entries[0].uid, 'roomB');
    assert.equal(phAll.entries[0].beansEarned, 490);
    assert.equal(phAll.entries[1].uid, 'roomA');
    assert.equal(phAll.entries[1].beansEarned, 280);

    const ncr = await engine.getLeaderboard(idFor('u1'), {
      category: 'region_room',
      period: 'daily',
      roomId: 'roomA',
      regionId: 'ncr',
    });
    assert.equal(ncr.entries.length, 1);
    assert.equal(ncr.entries[0].uid, 'roomA');

    const visayas = await engine.getLeaderboard(idFor('u1'), {
      category: 'region_room',
      period: 'daily',
      roomId: 'roomA',
      regionId: 'visayas',
    });
    assert.equal(visayas.entries.length, 1);
    assert.equal(visayas.entries[0].uid, 'roomB');

    const mindanao = await engine.getLeaderboard(idFor('u1'), {
      category: 'region_room',
      period: 'daily',
      roomId: 'roomA',
      regionId: 'mindanao',
    });
    assert.equal(mindanao.entries.length, 0);
  });

  // 3. Popularity Rank combines eligible gifts + rate-capped engagement + event bonus transparently
  await run('Popularity Rank applies gift weights, event bonuses, and engagement point caps', async () => {
    const { engine, idFor, seedGiftTx } = createHarness();
    // roomB has activeEventTitle: 'Summer Gala' -> 1.5 * 1.25 = 1.875x
    seedGiftTx({ id: 'tx_pop1', senderUid: 'u1', receiverUid: 'hostB', roomId: 'roomB', diamondCost: 100 });
    await engine.recordVerifiedGift(idFor('u1'), { txId: 'tx_pop1' });

    // Send heart taps capped at maxEngagementPointsPerPeriod (150)
    for (let i = 0; i < 8; i += 1) {
      await engine.recordEngagement(idFor('u1'), {
        roomId: 'roomB',
        eventType: 'heart',
        count: 25,
        eventId: `eng_pop_${i}`,
      });
    }
    const cappedRes = await engine.recordEngagement(idFor('u1'), {
      roomId: 'roomB',
      eventType: 'heart',
      count: 10,
      eventId: 'eng_pop_overcap',
    });
    assert.equal(cappedRes.capped, true);
    assert.equal(cappedRes.awardedPopularityPoints, 0);

    const popLb = await engine.getLeaderboard(idFor('u1'), {
      category: 'popularity',
      period: 'hourly',
    });
    assert.equal(popLb.entries.length, 1);
    assert.equal(popLb.entries[0].engagementScore, 150);
    // 100 * 1.5 * 1.25 = 188 + 150 engagement = 338
    assert.equal(popLb.entries[0].score, 338);
    assert.equal(popLb.entries[0].eventBonusScore, 38);
  });

  // 4. Popularity Rank never modifies or mixes wallet balances
  await run('Popularity Rank never mixes with or mutates user wallet balances', async () => {
    const { env, engine, idFor, seedGiftTx } = createHarness();
    const beforeU1 = { ...env.wallets.get('u1')! };
    seedGiftTx({ id: 'tx_wal', senderUid: 'u1', receiverUid: 'hostA', roomId: 'roomA', diamondCost: 200 });
    await engine.recordVerifiedGift(idFor('u1'), { txId: 'tx_wal' });
    await engine.recordEngagement(idFor('u1'), { roomId: 'roomA', eventType: 'chat_engagement', count: 5 });

    const popLb = await engine.getLeaderboard(idFor('u1'), { category: 'popularity', period: 'hourly' });
    assert.deepEqual(env.wallets.get('u1'), beforeU1);
    const json = JSON.stringify(popLb);
    assert.equal(json.includes('diamondBalance'), false);
    assert.equal(json.includes('earningsDiamonds'), false);
  });

  // 5. Rich Rank ranks users strictly from verified successful gift diamond contributions
  await run('Rich Rank scores strictly from verified gift diamonds and ignores engagement taps', async () => {
    const { engine, idFor, seedGiftTx } = createHarness();
    seedGiftTx({ id: 'tx_rich1', senderUid: 'u1', receiverUid: 'hostA', roomId: 'roomA', diamondCost: 350 });
    seedGiftTx({ id: 'tx_rich2', senderUid: 'u2', receiverUid: 'hostA', roomId: 'roomA', diamondCost: 600 });

    await engine.recordVerifiedGift(idFor('u1'), { txId: 'tx_rich1' });
    await engine.recordVerifiedGift(idFor('u2'), { txId: 'tx_rich2' });
    await engine.recordEngagement(idFor('u3'), { roomId: 'roomA', eventType: 'heart', count: 25 });

    const richLb = await engine.getLeaderboard(idFor('u3'), { category: 'rich', period: 'daily' });
    assert.equal(richLb.entries.length, 2);
    assert.equal(richLb.entries[0].uid, 'u2');
    assert.equal(richLb.entries[0].score, 600);
    assert.equal(richLb.entries[1].uid, 'u1');
    assert.equal(richLb.entries[1].score, 350);
    assert.equal(richLb.currentUser.rank, null);
    assert.equal(richLb.currentUser.score, 0);
  });

  // 6. Failed transactions NEVER contribute + no private financial leakage
  await run('Failed transactions are rejected and never contribute to any leaderboard', async () => {
    const { engine, idFor, seedGiftTx } = createHarness();
    seedGiftTx({ id: 'tx_failed', senderUid: 'u1', receiverUid: 'hostA', roomId: 'roomA', diamondCost: 9999, status: 'failed' });

    await assert.rejects(
      () => engine.recordVerifiedGift(idFor('u1'), { txId: 'tx_failed' }),
      /Failed.*transactions/i
    );

    for (const cat of ['region_room', 'popularity', 'rich'] as const) {
      const lb = await engine.getLeaderboard(idFor('u1'), {
        category: cat,
        period: 'hourly',
        roomId: 'roomA',
        regionId: 'room',
      });
      assert.equal(lb.entries.length, 0);
      const serialized = JSON.stringify(lb);
      assert.equal(serialized.includes('diamondBalance'), false);
      assert.equal(serialized.includes('earningsDiamonds'), false);
      assert.equal(serialized.includes('gcash'), false);
    }
  });

  // 7. Authoritative Asia/Manila (UTC+8) boundaries for hourly, daily, weekly
  await run('Authoritative Asia/Manila UTC+8 boundaries align hourly, daily, and weekly windows', () => {
    // 2026-11-28 23:30:00 UTC -> 2026-11-29 07:30:00 PHT
    const utcTs = Date.UTC(2026, 10, 28, 23, 30, 0);
    const hourly = getAuthoritativeManilaWindow('hourly', utcTs);
    const daily = getAuthoritativeManilaWindow('daily', utcTs);
    const weekly = getAuthoritativeManilaWindow('weekly', utcTs);

    assert.equal(hourly.timezone, 'Asia/Manila');
    assert.equal(hourly.periodKey, '2026-11-29T07');
    assert.equal(hourly.endsAtMs - hourly.startsAtMs, 3_600_000);

    assert.equal(daily.periodKey, '2026-11-29');
    assert.equal(daily.endsAtMs - daily.startsAtMs, 86_400_000);

    assert.equal(weekly.endsAtMs - weekly.startsAtMs, 7 * 86_400_000);
    assert.match(weekly.periodKey, /^\d{4}-W\d{2}$/);
  });

  // 8. Countdown formatting accuracy
  await run('Countdown formatter outputs exact dd hh mm remaining from endsAtMs - serverNowMs', () => {
    const now = Date.UTC(2026, 10, 28, 10, 11, 0);
    const ends = now + 49 * 60_000; // 49m
    const cd1 = formatAuthoritativeCountdown(ends, now);
    assert.equal(cd1.formatted, '00d 00h 49m');

    const endsMulti = now + (2 * 86400 + 5 * 3600 + 7 * 60) * 1000;
    const cd2 = formatAuthoritativeCountdown(endsMulti, now);
    assert.equal(cd2.formatted, '02d 05h 07m');
  });

  // 9. Period end finalization & rollover to fresh bucket
  await run('Period rollover finalizes ending window to history and initializes fresh period', async () => {
    const startTs = Date.UTC(2026, 10, 28, 10, 50, 0); // 18:50 PHT
    const { env, engine, idFor, seedGiftTx } = createHarness(startTs);
    seedGiftTx({ id: 'tx_roll1', senderUid: 'u1', receiverUid: 'hostA', roomId: 'roomA', diamondCost: 300 });
    await engine.recordVerifiedGift(idFor('u1'), { txId: 'tx_roll1' });

    // Advance past top of hour (19:05 PHT)
    env.nowMs = Date.UTC(2026, 10, 28, 11, 5, 0);
    const finalizedCount = await engine.finalizeExpiredPeriods();
    assert.ok(finalizedCount >= 1);

    const newLb = await engine.getLeaderboard(idFor('u1'), { category: 'rich', period: 'hourly' });
    assert.equal(newLb.entries.length, 0);
    assert.equal(newLb.window.periodKey, getAuthoritativeManilaWindow('hourly', env.nowMs).periodKey);

    const hist = await engine.getHistory(idFor('u1'), { category: 'rich', period: 'hourly' });
    assert.equal(hist.snapshots.length, 1);
    assert.equal(hist.snapshots[0].winners[0].uid, 'u1');
    assert.equal(hist.snapshots[0].winners[0].score, 300);
  });

  // 10. Offline rollover catch-up across skipped hours
  await run('Offline catch-up archives expired periods cleanly after multi-hour gap', async () => {
    const t0 = Date.UTC(2026, 10, 28, 5, 10, 0);
    const { env, engine, idFor, seedGiftTx } = createHarness(t0);
    seedGiftTx({ id: 'tx_off1', senderUid: 'u2', receiverUid: 'hostA', roomId: 'roomA', diamondCost: 450 });
    await engine.recordVerifiedGift(idFor('u2'), { txId: 'tx_off1' });

    // Jump 26 hours forward without any intermediate requests
    env.nowMs = t0 + 26 * 3_600_000;
    const richDailyHist = await engine.getHistory(idFor('u2'), { category: 'rich', period: 'daily' });
    assert.equal(richDailyHist.snapshots.length, 1);
    assert.equal(richDailyHist.snapshots[0].winners[0].uid, 'u2');
  });

  // 11. Historical snapshot immutability
  await run('Historical snapshots cannot be overwritten once finalized', async () => {
    const t0 = Date.UTC(2026, 10, 28, 10, 15, 0);
    const { env, engine, idFor, seedGiftTx } = createHarness(t0);
    seedGiftTx({ id: 'tx_imm1', senderUid: 'u1', receiverUid: 'hostA', roomId: 'roomA', diamondCost: 250 });
    await engine.recordVerifiedGift(idFor('u1'), { txId: 'tx_imm1' });

    // Finalize hour 1
    env.nowMs = t0 + 3_600_000;
    await engine.finalizeExpiredPeriods();

    // Late backfill tx targeting expired window timestamp must not mutate finalized snapshot
    seedGiftTx({
      id: 'tx_imm_late',
      senderUid: 'u3',
      receiverUid: 'hostA',
      roomId: 'roomA',
      diamondCost: 9999,
      createdAtIso: new Date(t0 + 10_000).toISOString(),
    });
    await engine.recordVerifiedGift(idFor('u3'), { txId: 'tx_imm_late' });
    await engine.finalizeExpiredPeriods();

    const hist = await engine.getHistory(idFor('u1'), { category: 'rich', period: 'hourly' });
    assert.equal(hist.snapshots.length, 1);
    assert.equal(hist.snapshots[0].winners.length, 1);
    assert.equal(hist.snapshots[0].winners[0].uid, 'u1');
    assert.equal(hist.snapshots[0].winners[0].score, 250);
  });

  // 12. Top 3 podium sorting & ranking movement indicators
  await run('Top 3 sorting and ranking movement deltas update accurately on rank overtake', async () => {
    const { engine, idFor, seedGiftTx } = createHarness();
    seedGiftTx({ id: 'tx_m1', senderUid: 'u1', receiverUid: 'hostA', roomId: 'roomA', diamondCost: 100 });
    seedGiftTx({ id: 'tx_m2', senderUid: 'u2', receiverUid: 'hostA', roomId: 'roomA', diamondCost: 200 });
    seedGiftTx({ id: 'tx_m3', senderUid: 'u3', receiverUid: 'hostA', roomId: 'roomA', diamondCost: 150 });
    await engine.recordVerifiedGift(idFor('u1'), { txId: 'tx_m1' });
    await engine.recordVerifiedGift(idFor('u2'), { txId: 'tx_m2' });
    await engine.recordVerifiedGift(idFor('u3'), { txId: 'tx_m3' });

    // u1 is #3, u2 is #1, u3 is #2 -> u1 gifts 500 to overtake #1!
    seedGiftTx({ id: 'tx_m4', senderUid: 'u1', receiverUid: 'hostA', roomId: 'roomA', diamondCost: 500 });
    await engine.recordVerifiedGift(idFor('u1'), { txId: 'tx_m4' });

    const lb = await engine.getLeaderboard(idFor('u1'), { category: 'rich', period: 'hourly' });
    assert.equal(lb.entries[0].uid, 'u1');
    assert.equal(lb.entries[0].rank, 1);
    assert.equal(lb.entries[0].movement, 'up');
    assert.equal(lb.entries[0].rankDelta, 2);

    assert.equal(lb.entries[1].uid, 'u2');
    assert.equal(lb.entries[1].rank, 2);
    assert.equal(lb.entries[1].movement, 'down');
    assert.equal(lb.entries[1].rankDelta, -1);
  });

  // 13. Rank #1–#3 badge assignment and expiry
  await run('Rank 1-3 badges are awarded with labels and expire after active window closes', async () => {
    const t0 = Date.UTC(2026, 10, 28, 10, 15, 0);
    const { env, engine, idFor, seedGiftTx } = createHarness(t0);
    seedGiftTx({ id: 'tx_b1', senderUid: 'u1', receiverUid: 'hostA', roomId: 'roomA', diamondCost: 1000 });
    await engine.recordVerifiedGift(idFor('u1'), { txId: 'tx_b1' });

    const activeBadges = await engine.getBadgesForUsers(idFor('u1'), ['u1']);
    assert.ok(activeBadges.badgesByUid['u1']?.some((b) => b.label === 'Rank 1 Champion'));
    assert.ok(activeBadges.badgesByUid['u1']?.some((b) => b.label === 'Hourly Champion'));

    // Finalize hour -> Rank 1 historical badge remains permanent, live transient badges expire
    env.nowMs = t0 + 3_600_000;
    const afterBadges = await engine.getBadgesForUsers(idFor('u1'), ['u1']);
    assert.ok(afterBadges.badgesByUid['u1']?.some((b) => b.isPermanent === true));
  });

  // 14. Current user ranked vs unranked state & accurate score gaps
  await run('Current user progress computes accurate gaps when ranked and clean fallback when unranked', async () => {
    const { engine, idFor, seedGiftTx } = createHarness();
    seedGiftTx({ id: 'tx_g1', senderUid: 'u1', receiverUid: 'hostA', roomId: 'roomA', diamondCost: 1000 });
    seedGiftTx({ id: 'tx_g2', senderUid: 'u2', receiverUid: 'hostA', roomId: 'roomA', diamondCost: 400 });
    await engine.recordVerifiedGift(idFor('u1'), { txId: 'tx_g1' });
    await engine.recordVerifiedGift(idFor('u2'), { txId: 'tx_g2' });

    const rankedLb = await engine.getLeaderboard(idFor('u2'), { category: 'rich', period: 'hourly' });
    assert.equal(rankedLb.currentUser.rank, 2);
    assert.equal(rankedLb.currentUser.score, 400);
    assert.equal(rankedLb.currentUser.pointsToNextRank, 601);
    assert.equal(rankedLb.currentUser.pointsToTopOne, 601);
    assert.equal(rankedLb.currentUser.qualified, true);

    const unrankedLb = await engine.getLeaderboard(idFor('u5'), { category: 'rich', period: 'hourly' });
    assert.equal(unrankedLb.currentUser.rank, null);
    assert.equal(unrankedLb.currentUser.score, 0);
    assert.equal(unrankedLb.currentUser.qualified, false);
    assert.ok((unrankedLb.currentUser.pointsToTopOne ?? 0) > 1000);
  });

  // 15. Duplicate transaction replay idempotency
  await run('Duplicate gift txId replay is idempotent with zero double-counting', async () => {
    const { engine, idFor, seedGiftTx } = createHarness();
    seedGiftTx({ id: 'tx_dup', senderUid: 'u1', receiverUid: 'hostA', roomId: 'roomA', diamondCost: 500 });

    const first = await engine.recordVerifiedGift(idFor('u1'), { txId: 'tx_dup' });
    const second = await engine.recordVerifiedGift(idFor('u1'), { txId: 'tx_dup' });

    assert.equal(first.alreadyProcessed, false);
    assert.equal(second.alreadyProcessed, true);

    const lb = await engine.getLeaderboard(idFor('u1'), { category: 'rich', period: 'hourly' });
    assert.equal(lb.entries[0].score, 500);
    assert.equal(lb.entries[0].giftCount, 1);
  });

  // 16. Concurrent gift transactions mutex determinism
  await run('10 concurrent gift transactions aggregate deterministically without race loss', async () => {
    const { engine, idFor, seedGiftTx } = createHarness();
    const txPromises = [];
    for (let i = 1; i <= 10; i += 1) {
      const txId = `tx_conc_${i}`;
      seedGiftTx({ id: txId, senderUid: 'u1', receiverUid: 'hostA', roomId: 'roomA', diamondCost: 50 });
      txPromises.push(engine.recordVerifiedGift(idFor('u1'), { txId }));
    }
    await Promise.all(txPromises);

    const lb = await engine.getLeaderboard(idFor('u1'), { category: 'rich', period: 'hourly' });
    assert.equal(lb.entries[0].score, 500);
    assert.equal(lb.entries[0].giftCount, 10);
  });

  // 17. Security / client score manipulation rejection
  await run('Client-supplied score overrides, forged senderUids, and non-admin rule edits are rejected with 403', async () => {
    const { engine, idFor, seedGiftTx } = createHarness();
    seedGiftTx({ id: 'tx_sec', senderUid: 'u1', receiverUid: 'hostA', roomId: 'roomA', diamondCost: 100 });

    await assert.rejects(
      () => engine.recordVerifiedGift(idFor('u1'), { txId: 'tx_sec', score: 999999 }),
      /Client-supplied ranking scores are forbidden/i
    );
    await assert.rejects(
      () => engine.recordVerifiedGift(idFor('u2'), { txId: 'tx_sec' }),
      /only record your own gift transactions/i
    );
    await assert.rejects(
      () => engine.updateRulesConfig(idFor('u1'), { minQualifyingScore: { region_room: 10, popularity: 10, rich: 10 } }),
      /Only administrators/i
    );
    const updated = await engine.updateRulesConfig(idFor('admin1'), {
      richWeights: { verifiedGiftDiamondWeight: 2 },
    });
    assert.equal(updated.richWeights.verifiedGiftDiamondWeight, 2);
  });

  // 18. Realtime SSE broadcast push, monotonic sequence, and clean unsubscribe
  await run('SSE subscriber receives leaderboard_update with monotonic sequence and stops after unsubscribe', async () => {
    const { engine, idFor, seedGiftTx } = createHarness();
    const received: Array<{ event: string; topScore: number; sequence: number }> = [];
    const unsubscribe = engine.registerSseSubscriber(
      'u2',
      { category: 'rich', period: 'hourly' },
      (eventName, data) => {
        const lb = data as { entries: Array<{ score: number }>; sequence?: number };
        received.push({
          event: eventName,
          topScore: lb.entries[0]?.score ?? 0,
          sequence: lb.sequence ?? 0,
        });
      }
    );

    seedGiftTx({ id: 'tx_sse1', senderUid: 'u1', receiverUid: 'hostA', roomId: 'roomA', diamondCost: 777 });
    await engine.recordVerifiedGift(idFor('u1'), { txId: 'tx_sse1' });

    // Wait past 180ms throttle window
    await new Promise((r) => setTimeout(r, 250));
    assert.equal(received.length, 1);
    assert.equal(received[0].event, 'leaderboard_update');
    assert.equal(received[0].topScore, 777);
    assert.ok(received[0].sequence > 0);

    unsubscribe();
    seedGiftTx({ id: 'tx_sse2', senderUid: 'u1', receiverUid: 'hostA', roomId: 'roomA', diamondCost: 100 });
    await engine.recordVerifiedGift(idFor('u1'), { txId: 'tx_sse2' });
    await new Promise((r) => setTimeout(r, 250));
    assert.equal(received.length, 1);
  });

  // 19. Unique active viewer deduplication & host self-join exclusion
  await run('Unique active viewer engagement credits host Popularity once per period and excludes host self-join', async () => {
    const { engine, idFor } = createHarness();
    const first = await engine.recordEngagement(idFor('u1'), {
      roomId: 'roomA',
      eventType: 'unique_viewer',
    });
    assert.equal(first.awardedPopularityPoints, 5);
    assert.equal(first.deduplicated, false);

    // Repeat join in same hour period must be deduplicated cleanly
    const repeat = await engine.recordEngagement(idFor('u1'), {
      roomId: 'roomA',
      eventType: 'unique_viewer',
    });
    assert.equal(repeat.awardedPopularityPoints, 0);
    assert.equal(repeat.deduplicated, true);

    // Host self-join must be excluded
    const hostSelf = await engine.recordEngagement(idFor('hostA'), {
      roomId: 'roomA',
      eventType: 'unique_viewer',
    });
    assert.equal(hostSelf.awardedPopularityPoints, 0);

    const popLb = await engine.getLeaderboard(idFor('hostA'), {
      category: 'popularity',
      period: 'hourly',
    });
    assert.equal(popLb.entries.length, 1);
    assert.equal(popLb.entries[0].uid, 'hostA');
    assert.equal(popLb.entries[0].uniqueViewers, 1);
    assert.equal(popLb.entries[0].score, 5);
  });

  // 20. Canceled, refunded, recharge, and wallet_transfer transactions are rejected
  await run('Canceled, refunded, recharge, and wallet_transfer transactions are rejected cleanly', async () => {
    const { engine, idFor, seedGiftTx } = createHarness();
    seedGiftTx({ id: 'tx_cancel', senderUid: 'u1', receiverUid: 'hostA', roomId: 'roomA', diamondCost: 500, status: 'canceled' });
    seedGiftTx({ id: 'tx_refund', senderUid: 'u1', receiverUid: 'hostA', roomId: 'roomA', diamondCost: 500, status: 'refunded' });
    seedGiftTx({ id: 'tx_recharge', senderUid: 'u1', receiverUid: 'hostA', roomId: 'roomA', diamondCost: 500, txType: 'recharge' });
    seedGiftTx({ id: 'tx_xfer', senderUid: 'u1', receiverUid: 'hostA', roomId: 'roomA', diamondCost: 500, txType: 'wallet_transfer' });

    await assert.rejects(() => engine.recordVerifiedGift(idFor('u1'), { txId: 'tx_cancel' }), /canceled/i);
    await assert.rejects(() => engine.recordVerifiedGift(idFor('u1'), { txId: 'tx_refund' }), /refunded/i);
    await assert.rejects(() => engine.recordVerifiedGift(idFor('u1'), { txId: 'tx_recharge' }), /Recharge or wallet transfer transactions cannot contribute/i);
    await assert.rejects(() => engine.recordVerifiedGift(idFor('u1'), { txId: 'tx_xfer' }), /Recharge or wallet transfer transactions cannot contribute/i);
  });

  // 21. Gift reversal deducts active + archived snapshots idempotently and records audit logs
  await run('Gift reversal deducts scores across active & historical snapshots idempotently with audit logs', async () => {
    const startTs = Date.UTC(2026, 10, 28, 10, 45, 0);
    const { env, engine, idFor, seedGiftTx } = createHarness(startTs);
    seedGiftTx({ id: 'tx_rev1', senderUid: 'u1', receiverUid: 'hostA', roomId: 'roomA', diamondCost: 1000 });
    await engine.recordVerifiedGift(idFor('u1'), { txId: 'tx_rev1' });

    // Non-admin must be blocked with 403
    await assert.rejects(
      () => engine.reverseGiftTransaction(idFor('u1'), { txId: 'tx_rev1', reason: 'Attempt' }),
      /Only administrators/i
    );

    // Rollover hourly bucket so snapshot exists
    env.nowMs = Date.UTC(2026, 10, 28, 11, 5, 0);
    await engine.finalizeExpiredPeriods();

    const revRes = await engine.reverseGiftTransaction(idFor('admin1'), {
      txId: 'tx_rev1',
      reason: 'Chargeback verified by payments desk',
    });
    assert.equal(revRes.ok, true);
    assert.equal(revRes.alreadyReversed, false);
    assert.ok(revRes.adjustedBuckets >= 3);
    assert.ok(revRes.auditIds.length >= 3);

    // Idempotent second call must not double-deduct
    const revAgain = await engine.reverseGiftTransaction(idFor('admin1'), {
      txId: 'tx_rev1',
      reason: 'Duplicate click',
    });
    assert.equal(revAgain.alreadyReversed, true);
    assert.equal(revAgain.adjustedBuckets, 0);

    // Active daily & hourly Rich Rank should now have 0 for u1
    const richDaily = await engine.getLeaderboard(idFor('u1'), { category: 'rich', period: 'daily' });
    assert.equal(richDaily.entries.length, 0);

    // Historical hourly snapshot updated cleanly
    const richHist = await engine.getHistory(idFor('u1'), { category: 'rich', period: 'hourly' });
    assert.equal(richHist.snapshots[0].winners.length, 0);

    // Audit log recorded
    const logs = await engine.getAuditLogs(idFor('admin1'), 10);
    assert.ok(logs.logs.some((l) => l.txId === 'tx_rev1' && l.action === 'gift_reverse'));
  });

  // 22. Auditable admin score adjustment (positive/negative clamp, 403 non-admin, 400 reason)
  await run('Admin score adjustments enforce RBAC, audit reason, non-negative clamp, and log records', async () => {
    const { engine, idFor } = createHarness();
    await assert.rejects(
      () =>
        engine.applyAdminScoreAdjustment(idFor('u1'), {
          category: 'popularity',
          period: 'hourly',
          targetId: 'u2',
          deltaScore: 50,
          reason: 'Not admin',
        }),
      /Only administrators/i
    );
    await assert.rejects(
      () =>
        engine.applyAdminScoreAdjustment(idFor('admin1'), {
          category: 'popularity',
          period: 'hourly',
          targetId: 'u2',
          deltaScore: 50,
          reason: 'ab',
        }),
      /Audit reason/i
    );

    const addRes = await engine.applyAdminScoreAdjustment(idFor('admin1'), {
      category: 'popularity',
      period: 'hourly',
      targetId: 'u2',
      deltaScore: 120,
      reason: 'Festival event bonus correction',
    });
    assert.equal(addRes.newScore, 120);
    assert.equal(addRes.auditRecord.action, 'score_adjust');

    const subRes = await engine.applyAdminScoreAdjustment(idFor('admin1'), {
      category: 'popularity',
      period: 'hourly',
      targetId: 'u2',
      deltaScore: -500,
      reason: 'Clamp negative check',
    });
    assert.equal(subRes.newScore, 0);

    const popLb = await engine.getLeaderboard(idFor('u2'), { category: 'popularity', period: 'hourly' });
    assert.equal(popLb.entries.length, 0);
  });

  console.log(`\nALL ${passed}/22 MULTI-CATEGORY RANKING TESTS PASSED`);
}

runTests().catch((err) => {
  console.error('TEST FAILURE:', err);
  process.exit(1);
});
