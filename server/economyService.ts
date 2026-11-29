import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  fetchFirestoreDocument,
  getFirestoreAuthToken,
  getFirestoreDocName,
  getServiceAccountCredentials,
  HttpError,
  runFirestoreAtomicTransaction,
  runFirestoreCollectionQuery,
  toFirestoreFields,
  verifyApprovedMemberProfile,
  type AuthorizedMemberProfile,
  type FirestoreRestWriteOp,
  type VerifiedMemberIdentity,
} from './authAndConfig.ts';
import { rankingEngine } from './rankingService.ts';
import { discoveryAndPkEngine } from './discoveryAndPkService.ts';
import {
  getAuthoritativeManilaWindow,
  getRegionDisplayLabel,
  inferRegionFromLocation,
  sanitizeScopeSegment,
} from '../src/utils/rankingBadges.ts';
import type { RankingCategory, RankingPeriod } from '../src/types/community.ts';

export interface AuthoritativeGiftSpec {
  id: string;
  name: string;
  icon: string;
  diamonds: number;
  creatorShare: number;
}

export interface AuthoritativeMissionSpec {
  id: string;
  title: string;
  category: 'daily' | 'weekly' | 'creator';
  targetCount: number;
  rewardDiamonds: number;
  rewardXp: number;
}

export const AUTHORITATIVE_VIRTUAL_GIFTS: ReadonlyMap<string, AuthoritativeGiftSpec> = new Map(
  [
    { id: 'gift_rose', name: 'Pinoy Rose', icon: '🌹', diamonds: 10, creatorShare: 7 },
    { id: 'gift_heart', name: 'Kilig Heart', icon: '💜', diamonds: 25, creatorShare: 18 },
    { id: 'gift_mic', name: 'Golden Mic', icon: '🎤', diamonds: 50, creatorShare: 35 },
    { id: 'gift_rose_bouquet', name: 'Rose Bouquet', icon: '💐', diamonds: 99, creatorShare: 70 },
    { id: 'gift_star', name: 'Lucky Star', icon: '🌟', diamonds: 120, creatorShare: 85 },
    { id: 'gift_perfume', name: 'Manila Glam', icon: '✨', diamonds: 300, creatorShare: 210 },
    { id: 'gift_crown', name: 'HIRAYA Crown', icon: '👑', diamonds: 700, creatorShare: 500 },
    { id: 'gift_castle', name: 'Emerald Palace', icon: '🏰', diamonds: 1500, creatorShare: 1050 },
    { id: 'gift_supercar', name: 'Super Car', icon: '🏎️', diamonds: 2500, creatorShare: 1750 },
  ].map((g) => [g.id, g])
);

export const AUTHORITATIVE_MISSIONS: ReadonlyMap<string, AuthoritativeMissionSpec> = new Map(
  [
    {
      id: 'daily_live_watch',
      title: 'Watch Live for 30 min',
      category: 'daily' as const,
      targetCount: 30,
      rewardDiamonds: 50,
      rewardXp: 120,
    },
    {
      id: 'daily_send_gifts',
      title: 'Send 3 Gifts',
      category: 'daily' as const,
      targetCount: 3,
      rewardDiamonds: 100,
      rewardXp: 250,
    },
    {
      id: 'weekly_follow_creators',
      title: 'Follow 5 Creators',
      category: 'weekly' as const,
      targetCount: 5,
      rewardDiamonds: 50,
      rewardXp: 150,
    },
    {
      id: 'creator_go_live',
      title: 'Host a HIRAYA Room',
      category: 'creator' as const,
      targetCount: 1,
      rewardDiamonds: 80,
      rewardXp: 300,
    },
  ].map((m) => [m.id, m])
);

export const HEAT_WEIGHTS = {
  chatMessage: 10,
  guestSeatJoin: 50,
  roomShare: 20,
} as const;

export const HEAT_COOLDOWN_MS = {
  chat: 5_000,
  share: 10_000,
} as const;

export const ROOM_REWARD_DIAMONDS = 25;
export const PARTICIPANT_REWARD_DIAMONDS = 15;
export const ROOM_REWARD_STARS_REQUIRED = 50;
export const PARTICIPANT_REWARD_STARS_REQUIRED = 30;

const VALID_ID_RE = /^[a-zA-Z0-9_-]{2,128}$/;

function computeLevelFromXp(xp: number): number {
  const safeXp = Math.max(0, Math.round(Number(xp) || 0));
  return Math.max(1, Math.min(999, 1 + Math.floor(safeXp / 300)));
}

function computeDailyTaskStars(params: {
  beansReceived: number;
  uniqueGiversCount: number;
  uniqueGuestsCount: number;
  heartCount: number;
}): number {
  const beansStars =
    params.beansReceived >= 100
      ? 15
      : Math.floor((Math.max(0, params.beansReceived) / 100) * 15);
  const giverStars =
    params.uniqueGiversCount >= 3 ? 15 : Math.max(0, params.uniqueGiversCount) * 5;
  const guestStars =
    params.uniqueGuestsCount >= 2 ? 10 : Math.max(0, params.uniqueGuestsCount) * 5;
  const heartStars =
    params.heartCount >= 30
      ? 10
      : Math.floor((Math.max(0, params.heartCount) / 30) * 10);
  return Math.min(50, Math.max(0, beansStars + giverStars + guestStars + heartStars));
}

function getManilaMissionEntryId(
  uid: string,
  mission: AuthoritativeMissionSpec,
  nowMs: number
): string {
  const suffix =
    mission.category === 'weekly'
      ? `w_${getAuthoritativeManilaWindow('weekly', nowMs).periodKey}`
      : `d_${getAuthoritativeManilaWindow('daily', nowMs).periodKey}`;
  return sanitizeScopeSegment(`${uid}_${mission.id}_${suffix}`, 'mission');
}

export interface AtomicTxContext {
  batchGet: (paths: string[]) => Promise<Map<string, Record<string, unknown> | null>>;
  commit: (writes: FirestoreRestWriteOp[]) => Promise<void>;
}

export interface EconomyEngineDeps {
  nowFn?: () => number;
  verifyMember: (identity: VerifiedMemberIdentity) => Promise<AuthorizedMemberProfile>;
  getAuthToken: (fallbackBearer?: string) => Promise<string | null>;
  fetchDoc: (path: string, bearer: string) => Promise<Record<string, unknown> | null>;
  queryCollection: (
    collectionId: string,
    bearer: string,
    options?: {
      orderByField?: string;
      direction?: 'ASCENDING' | 'DESCENDING';
      limit?: number;
    }
  ) => Promise<Array<{ id: string; data: Record<string, unknown> }>>;
  runAtomicTransaction: <T>(fn: (ctx: AtomicTxContext) => Promise<T>) => Promise<T>;
  applyGiftToRankings: (
    verifiedTx: {
      id: string;
      senderUid: string;
      senderName: string;
      receiverUid: string;
      receiverName: string;
      roomId: string;
      giftId: string;
      giftName: string;
      diamondCost: number;
      creatorShare: number;
      txType: string;
      status: string;
      createdAtIso: string;
    },
    metadata?: {
      senderProfile?: {
        uid: string;
        username: string;
        displayName: string;
        avatarUrl: string;
        userLevel: number;
        vipLevel: number;
        city: string;
        country: string;
      };
      receiverProfile?: {
        uid: string;
        username: string;
        displayName: string;
        avatarUrl: string;
        userLevel: number;
        vipLevel: number;
        city: string;
        country: string;
      };
      roomSummary?: {
        id: string;
        title: string;
        hostUid: string;
        hostName: string;
        hostAvatar: string;
        category: string;
        regionId: string;
        isActive: boolean;
        activeEventTitle: string;
      };
    }
  ) => Promise<unknown>;
}

function defaultDocName(docPath: string): string {
  return getFirestoreDocName(docPath);
}

function createSetWrite(
  docPath: string,
  data: Record<string, unknown>,
  options?: { exists?: boolean; serverTimestampField?: string }
): FirestoreRestWriteOp {
  const op: FirestoreRestWriteOp = {
    update: {
      name: defaultDocName(docPath),
      fields: toFirestoreFields(data),
    },
  };
  if (options?.exists !== undefined) {
    op.currentDocument = { exists: options.exists };
  }
  if (options?.serverTimestampField) {
    op.updateTransforms = [
      {
        fieldPath: options.serverTimestampField,
        setToServerValue: 'REQUEST_TIME',
      },
    ];
  }
  return op;
}

function createPatchWrite(
  docPath: string,
  fields: Record<string, unknown>,
  transforms?: Array<{
    fieldPath: string;
    increment?: number;
    serverTimestamp?: boolean;
  }>,
  existsPrecondition?: boolean
): FirestoreRestWriteOp {
  const fieldPaths = Object.keys(fields);
  const op: FirestoreRestWriteOp = {
    update: {
      name: defaultDocName(docPath),
      fields: toFirestoreFields(fields),
    },
    updateMask: { fieldPaths },
  };
  if (existsPrecondition !== undefined) {
    op.currentDocument = { exists: existsPrecondition };
  }
  if (transforms && transforms.length > 0) {
    op.updateTransforms = transforms.map((t) => {
      if (t.serverTimestamp) {
        return { fieldPath: t.fieldPath, setToServerValue: 'REQUEST_TIME' as const };
      }
      return {
        fieldPath: t.fieldPath,
        increment: { integerValue: String(Math.round(t.increment ?? 0)) },
      };
    });
  }
  return op;
}

export function createEconomyEngine(customDeps?: Partial<EconomyEngineDeps>) {
  const deps: EconomyEngineDeps = {
    nowFn: customDeps?.nowFn ?? (() => Date.now()),
    verifyMember: customDeps?.verifyMember ?? verifyApprovedMemberProfile,
    getAuthToken: customDeps?.getAuthToken ?? getFirestoreAuthToken,
    fetchDoc: customDeps?.fetchDoc ?? fetchFirestoreDocument,
    queryCollection: customDeps?.queryCollection ?? runFirestoreCollectionQuery,
    runAtomicTransaction:
      customDeps?.runAtomicTransaction ??
      ((fn) => runFirestoreAtomicTransaction((ctx) => fn(ctx))),
    applyGiftToRankings:
      customDeps?.applyGiftToRankings ??
      ((verifiedTx, metadata) => rankingEngine.applyVerifiedGiftDirect(verifiedTx, metadata)),
  };

  const enableDiskPersistence = !(customDeps && Object.keys(customDeps).length > 0);
  const diskEconomyPath = path.resolve(process.cwd(), '.hiraya-data', 'economy-state.json');

  const canRunAtomicTransactions = Boolean(
    customDeps?.runAtomicTransaction || getServiceAccountCredentials()
  );
  const chatShareCooldownMap = new Map<string, number>();
  const fallbackWalletsByUid = new Map<
    string,
    { diamondBalance: number; earningsDiamonds: number; totalSpent: number }
  >();
  const fallbackGuestDedup = new Set<string>();

  if (enableDiskPersistence) {
    try {
      if (fs.existsSync(diskEconomyPath)) {
        const parsed = JSON.parse(fs.readFileSync(diskEconomyPath, 'utf8')) as {
          wallets?: Array<[string, { diamondBalance: number; earningsDiamonds: number; totalSpent: number }]>;
          guestDedup?: string[];
        };
        if (Array.isArray(parsed.wallets)) {
          for (const [uid, w] of parsed.wallets) {
            if (uid && w) fallbackWalletsByUid.set(uid, w);
          }
        }
        if (Array.isArray(parsed.guestDedup)) {
          for (const k of parsed.guestDedup) {
            if (typeof k === 'string') fallbackGuestDedup.add(k);
          }
        }
      }
    } catch {
      // Non-fatal fallback if unreadable
    }
  }

  function persistEconomyFallbackSync(): void {
    if (!enableDiskPersistence) return;
    try {
      fs.mkdirSync(path.dirname(diskEconomyPath), { recursive: true });
      const tmp = `${diskEconomyPath}.${process.pid}.tmp`;
      fs.writeFileSync(
        tmp,
        JSON.stringify({
          version: 1,
          savedAtIso: new Date().toISOString(),
          wallets: Array.from(fallbackWalletsByUid.entries()),
          guestDedup: Array.from(fallbackGuestDedup).slice(-5000),
        }),
        'utf8'
      );
      fs.renameSync(tmp, diskEconomyPath);
    } catch {
      // Non-fatal
    }
  }

  function getNow(): number {
    return deps.nowFn ? deps.nowFn() : Date.now();
  }

  async function ensureFallbackWallet(uid: string, bearer: string) {
    const existing = fallbackWalletsByUid.get(uid);
    if (existing) return existing;
    const doc = await deps.fetchDoc(`wallets/${uid}`, bearer).catch(() => null);
    const initialBal = Math.max(0, Math.round(Number(doc?.diamondBalance ?? 0)));
    const initialSpent = Math.max(0, Math.round(Number(doc?.totalSpent ?? 0)));
    const initialRecharged = Math.max(0, Math.round(Number(doc?.totalRecharged ?? 0)));
    const seededBal =
      initialBal === 0 && initialSpent === 0 && initialRecharged === 0 ? 5000 : initialBal;
    const wallet = {
      diamondBalance: seededBal,
      earningsDiamonds: Math.max(0, Math.round(Number(doc?.earningsDiamonds ?? 0))),
      totalSpent: initialSpent,
    };
    fallbackWalletsByUid.set(uid, wallet);
    return wallet;
  }

  async function sendGiftAtomic(
    identity: VerifiedMemberIdentity,
    body: Record<string, unknown>
  ) {
    const member = await deps.verifyMember(identity);
    if (member.isMuted && !member.isAdmin) {
      throw new HttpError(403, 'Muted accounts cannot send virtual gifts.');
    }

    const receiverUid = typeof body.receiverUid === 'string' ? body.receiverUid.trim() : '';
    const giftId = typeof body.giftId === 'string' ? body.giftId.trim() : '';
    const roomId = typeof body.roomId === 'string' ? body.roomId.trim() : '';
    const pkBattleId = typeof body.pkBattleId === 'string' ? body.pkBattleId.trim() : '';
    const rawQty = body.quantity === undefined ? 1 : Number(body.quantity);
    const quantity = Number.isFinite(rawQty) ? Math.round(rawQty) : 1;

    if (!VALID_ID_RE.test(receiverUid)) {
      throw new HttpError(400, 'Valid receiverUid is required.');
    }
    if (receiverUid === identity.uid) {
      throw new HttpError(400, 'You cannot send a gift to yourself.');
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 999) {
      throw new HttpError(400, 'Gift quantity must be between 1 and 999.');
    }
    if (roomId && !VALID_ID_RE.test(roomId)) {
      throw new HttpError(400, 'Invalid roomId.');
    }
    if (pkBattleId && !VALID_ID_RE.test(pkBattleId)) {
      throw new HttpError(400, 'Invalid pkBattleId.');
    }

    const giftSpec = AUTHORITATIVE_VIRTUAL_GIFTS.get(giftId);
    if (!giftSpec) {
      throw new HttpError(400, 'Unknown virtual gift item.');
    }

    const refNow = getNow();
    const nowIso = new Date(refNow).toISOString();
    const dateKey = getAuthoritativeManilaWindow('daily', refNow).periodKey;
    const totalDiamonds = giftSpec.diamonds * quantity;
    const totalBeans = giftSpec.creatorShare * quantity;
    const scaledName = quantity > 1 ? `${giftSpec.name} x${quantity}` : giftSpec.name;
    const txId = `gift_${refNow}_${crypto.randomBytes(4).toString('hex')}`;

    const senderWalletPath = `wallets/${identity.uid}`;
    const receiverWalletPath = `wallets/${receiverUid}`;
    const receiverUserPath = `users/${receiverUid}`;
    const senderDirPath = `memberDirectory/${identity.uid}`;
    const receiverDirPath = `memberDirectory/${receiverUid}`;
    const roomPath = roomId ? `liveRooms/${roomId}` : null;
    const dailyTaskPath = roomId ? `liveRooms/${roomId}/daily_tasks/${dateKey}` : null;
    const giverDedupPath = roomId
      ? `liveRooms/${roomId}/daily_tasks/${dateKey}/givers/${identity.uid}`
      : null;
    const pkPath = pkBattleId ? `pkBattles/${pkBattleId}` : null;

    if (!canRunAtomicTransactions) {
      const [senderWallet, receiverDir, senderDir, roomDoc] = await Promise.all([
        ensureFallbackWallet(identity.uid, identity.rawToken),
        deps.fetchDoc(receiverDirPath, identity.rawToken).catch(() => null),
        deps.fetchDoc(senderDirPath, identity.rawToken).catch(() => null),
        roomPath ? deps.fetchDoc(roomPath, identity.rawToken).catch(() => null) : Promise.resolve(null),
      ]);

      if (senderWallet.diamondBalance < totalDiamonds) {
        throw new HttpError(
          400,
          `Insufficient diamonds (${senderWallet.diamondBalance} available, ${totalDiamonds} needed).`
        );
      }

      senderWallet.diamondBalance -= totalDiamonds;
      senderWallet.totalSpent += totalDiamonds;
      const receiverWallet = await ensureFallbackWallet(receiverUid, identity.rawToken);
      receiverWallet.earningsDiamonds += totalBeans;

      const receiverName =
        String(
          receiverDir?.displayName ||
            (roomDoc && String(roomDoc.hostUid || '') === receiverUid ? roomDoc.hostName : '') ||
            'Creator'
        )
          .trim()
          .slice(0, 60) || 'Creator';

      const senderProfile = {
        uid: identity.uid,
        username: String(senderDir?.username || member.username || 'member'),
        displayName: String(senderDir?.displayName || member.displayName || 'HIRAYA Member'),
        avatarUrl: String(senderDir?.profilePicture || '/hiraya-emblem.svg'),
        userLevel: Math.max(1, Number(senderDir?.userLevel ?? 1) || 1),
        vipLevel: Math.max(0, Number(senderDir?.vipLevel ?? 0) || 0),
        city: String(senderDir?.city || ''),
        country: String(senderDir?.country || 'Philippines'),
      };

      const receiverProfile = {
        uid: receiverUid,
        username: String(receiverDir?.username || 'creator'),
        displayName: receiverName,
        avatarUrl: String(
          receiverDir?.profilePicture ||
            (roomDoc && String(roomDoc.hostUid || '') === receiverUid ? roomDoc.hostAvatar : '') ||
            '/hiraya-emblem.svg'
        ),
        userLevel: Math.max(1, Number(receiverDir?.userLevel ?? 1) || 1),
        vipLevel: Math.max(0, Number(receiverDir?.vipLevel ?? 0) || 0),
        city: String(receiverDir?.city || ''),
        country: String(receiverDir?.country || 'Philippines'),
      };

      const effectiveRegion = inferRegionFromLocation(
        receiverProfile.city,
        receiverProfile.country,
        String(roomDoc?.category || '')
      );
      const roomSummary = roomId
        ? {
            id: roomId,
            title: String(roomDoc?.title || `${receiverName}'s Room`),
            hostUid: String(roomDoc?.hostUid || receiverUid),
            hostName: String(roomDoc?.hostName || receiverName),
            hostAvatar: String(roomDoc?.hostAvatar || receiverProfile.avatarUrl),
            category: String(roomDoc?.category || 'Chat'),
            regionId: ['ncr', 'luzon', 'visayas', 'mindanao', 'ph_all'].includes(effectiveRegion)
              ? effectiveRegion
              : 'ph_all',
            isActive: roomDoc ? Boolean(roomDoc.isActive) : true,
            activeEventTitle: String(roomDoc?.activeEventTitle || ''),
          }
        : undefined;

      const giverKey = `${roomId}:${dateKey}:${identity.uid}`;
      const isNewGiverToday = Boolean(roomId && !fallbackGuestDedup.has(giverKey));
      if (roomId) fallbackGuestDedup.add(giverKey);

      const verifiedTx = {
        id: txId,
        senderUid: identity.uid,
        senderName: senderProfile.displayName.slice(0, 60),
        receiverUid,
        receiverName,
        roomId,
        giftId: giftSpec.id,
        giftName: scaledName,
        giftIcon: giftSpec.icon,
        diamondCost: totalDiamonds,
        creatorShare: totalBeans,
        txType: 'gift',
        status: 'completed',
        createdAtIso: nowIso,
      };

      await deps
        .applyGiftToRankings(verifiedTx, {
          senderProfile,
          receiverProfile,
          roomSummary,
        })
        .catch(() => {});

      persistEconomyFallbackSync();

      discoveryAndPkEngine.recordGiftEvent({
        roomId,
        receiverUid,
        diamondCost: totalDiamonds,
        pkBattleId,
      });

      return {
        transaction: verifiedTx,
        dateKey,
        isNewGiverToday,
      };
    }

    const committedInfo = await deps.runAtomicTransaction(async (ctx) => {
      const basePaths = [
        senderWalletPath,
        receiverWalletPath,
        receiverUserPath,
        senderDirPath,
        receiverDirPath,
      ];
      if (roomPath) basePaths.push(roomPath);
      if (dailyTaskPath) basePaths.push(dailyTaskPath);
      if (giverDedupPath) basePaths.push(giverDedupPath);
      if (pkPath) basePaths.push(pkPath);

      const docsMap = await ctx.batchGet(basePaths);
      const senderWallet = docsMap.get(senderWalletPath);
      const receiverWallet = docsMap.get(receiverWalletPath);
      const receiverUser = docsMap.get(receiverUserPath);
      const senderDir = docsMap.get(senderDirPath);
      const receiverDir = docsMap.get(receiverDirPath);
      const roomDoc = roomPath ? docsMap.get(roomPath) : null;
      const dailyTaskDoc = dailyTaskPath ? docsMap.get(dailyTaskPath) : null;
      const giverDedupDoc = giverDedupPath ? docsMap.get(giverDedupPath) : null;
      const pkDoc = pkPath ? docsMap.get(pkPath) : null;

      const currentBalance = Math.max(
        0,
        Math.round(Number(senderWallet?.diamondBalance ?? 0))
      );
      if (currentBalance < totalDiamonds) {
        throw new HttpError(
          400,
          `Insufficient diamonds (${currentBalance} available, ${totalDiamonds} needed). Recharge via GCash in Wallet.`
        );
      }

      const receiverName =
        String(
          receiverDir?.displayName ||
            receiverUser?.displayName ||
            (roomDoc && String(roomDoc.hostUid || '') === receiverUid
              ? roomDoc.hostName
              : '') ||
            'Creator'
        )
          .trim()
          .slice(0, 60) || 'Creator';

      const senderProfile = {
        uid: identity.uid,
        username: String(senderDir?.username || member.username || 'member'),
        displayName: String(senderDir?.displayName || member.displayName || 'HIRAYA Member'),
        avatarUrl: String(senderDir?.profilePicture || '/hiraya-emblem.svg'),
        userLevel: Math.max(1, Number(senderDir?.userLevel ?? 1) || 1),
        vipLevel: Math.max(0, Number(senderDir?.vipLevel ?? 0) || 0),
        city: String(senderDir?.city || ''),
        country: String(senderDir?.country || 'Philippines'),
      };

      const receiverProfile = {
        uid: receiverUid,
        username: String(receiverDir?.username || receiverUser?.username || 'creator'),
        displayName: receiverName,
        avatarUrl: String(
          receiverDir?.profilePicture ||
            receiverUser?.profilePicture ||
            (roomDoc && String(roomDoc.hostUid || '') === receiverUid ? roomDoc.hostAvatar : '') ||
            '/hiraya-emblem.svg'
        ),
        userLevel: Math.max(1, Number(receiverDir?.userLevel ?? receiverUser?.userLevel ?? 1) || 1),
        vipLevel: Math.max(0, Number(receiverDir?.vipLevel ?? receiverUser?.vipLevel ?? 0) || 0),
        city: String(receiverDir?.city || receiverUser?.city || ''),
        country: String(receiverDir?.country || receiverUser?.country || 'Philippines'),
      };

      const roomHostUid = String(roomDoc?.hostUid || receiverUid);
      let hostDir: Record<string, unknown> | null | undefined =
        roomHostUid === receiverUid
          ? receiverDir
          : roomHostUid === identity.uid
            ? senderDir
            : null;
      if (roomDoc && roomHostUid && roomHostUid !== receiverUid && roomHostUid !== identity.uid) {
        const hostFetch = await ctx.batchGet([`memberDirectory/${roomHostUid}`]);
        hostDir = hostFetch.get(`memberDirectory/${roomHostUid}`);
      }

      const derivedRegion = inferRegionFromLocation(
        String(hostDir?.city || receiverProfile.city || ''),
        String(hostDir?.country || receiverProfile.country || 'Philippines'),
        String(roomDoc?.category || '')
      );
      const effectiveRegion = ['ncr', 'luzon', 'visayas', 'mindanao', 'ph_all'].includes(
        derivedRegion
      )
        ? derivedRegion
        : 'ph_all';

      const roomTitle = String(roomDoc?.title || `${receiverName}'s Room`);
      const roomHostName = String(
        roomDoc?.hostName || hostDir?.displayName || receiverName || 'HIRAYA Host'
      );
      const roomHostAvatar = String(
        roomDoc?.hostAvatar || hostDir?.profilePicture || '/hiraya-emblem.svg'
      );

      // Prepare authoritative ranking targets for atomic update inside this transaction
      type AtomicRankingTarget = {
        category: RankingCategory;
        entryType: 'room' | 'user';
        entryKey: string;
        scopeId: string;
        regionId: string;
        roomId: string;
        points: number;
        beans: number;
      };
      const rankingTargets: AtomicRankingTarget[] = [
        {
          category: 'popularity',
          entryType: 'user',
          entryKey: receiverUid,
          scopeId: 'global',
          regionId: 'global',
          roomId,
          points: totalBeans,
          beans: totalBeans,
        },
        {
          category: 'rich',
          entryType: 'user',
          entryKey: identity.uid,
          scopeId: 'global',
          regionId: 'global',
          roomId,
          points: totalDiamonds,
          beans: 0,
        },
      ];
      if (roomId && roomDoc) {
        const cleanRoom = sanitizeScopeSegment(roomId, 'room');
        const regionScopes = new Set<string>(['room', 'ph_all']);
        if (['ncr', 'luzon', 'visayas', 'mindanao'].includes(effectiveRegion)) {
          regionScopes.add(effectiveRegion);
        }
        for (const reg of regionScopes) {
          rankingTargets.push({
            category: 'region_room',
            entryType: 'room',
            entryKey: cleanRoom,
            scopeId: reg === 'room' ? `room_${cleanRoom}` : `region_${reg}`,
            regionId: reg,
            roomId: cleanRoom,
            points: totalBeans,
            beans: totalBeans,
          });
        }
      }

      const rankingPlan: Array<{
        target: AtomicRankingTarget;
        period: RankingPeriod;
        window: ReturnType<typeof getAuthoritativeManilaWindow>;
        periodDocId: string;
        entryDocId: string;
        contribDocId: string;
        periodPath: string;
        entryPath: string;
      }> = [];
      const rankingPathsToRead: string[] = [];

      for (const target of rankingTargets) {
        const targetPeriods: RankingPeriod[] =
          target.category === 'rich'
            ? ['daily', 'weekly', 'all_time']
            : ['hourly', 'daily', 'weekly'];
        for (const period of targetPeriods) {
          const win = getAuthoritativeManilaWindow(period, refNow);
          const periodDocId = sanitizeScopeSegment(
            `${target.category}__${period}__${target.scopeId}__${win.periodKey}`,
            'period'
          );
          const entryDocId = sanitizeScopeSegment(
            `${periodDocId}__${target.entryKey}`,
            'entry'
          );
          const contribDocId = sanitizeScopeSegment(
            `${target.category}__${period}__${target.scopeId}__${win.periodKey}__gift__${txId}`,
            'contrib'
          );
          const periodPath = `rankingPeriods/${periodDocId}`;
          const entryPath = `rankingEntries/${entryDocId}`;
          rankingPathsToRead.push(periodPath, entryPath);
          rankingPlan.push({
            target,
            period,
            window: win,
            periodDocId,
            entryDocId,
            contribDocId,
            periodPath,
            entryPath,
          });
        }
      }

      const rankingDocsMap = await ctx.batchGet(rankingPathsToRead);

      const writes: FirestoreRestWriteOp[] = [];

      // 1. Sender wallet deduction + totalSpent
      writes.push(
        createSetWrite(senderWalletPath, {
          uid: identity.uid,
          diamondBalance: currentBalance - totalDiamonds,
          earningsDiamonds: Math.max(
            0,
            Math.round(Number(senderWallet?.earningsDiamonds ?? 0))
          ),
          totalRecharged: Math.max(
            0,
            Math.round(Number(senderWallet?.totalRecharged ?? 0))
          ),
          totalSpent:
            Math.max(0, Math.round(Number(senderWallet?.totalSpent ?? 0))) +
            totalDiamonds,
          lastTxId: txId,
          updatedAtIso: nowIso,
        })
      );

      // 2. Receiver Beans credit
      if (receiverWallet) {
        writes.push(
          createPatchWrite(
            receiverWalletPath,
            { lastTxId: txId, updatedAtIso: nowIso },
            [{ fieldPath: 'earningsDiamonds', increment: totalBeans }],
            true
          )
        );
      } else {
        writes.push(
          createSetWrite(
            receiverWalletPath,
            {
              uid: receiverUid,
              diamondBalance: 0,
              earningsDiamonds: totalBeans,
              totalRecharged: 0,
              totalSpent: 0,
              lastTxId: txId,
              updatedAtIso: nowIso,
            },
            { exists: false }
          )
        );
      }

      // 3. Immutable Gift Transaction record
      writes.push(
        createSetWrite(
          `giftTransactions/${txId}`,
          {
            id: txId,
            senderUid: identity.uid,
            senderName: senderProfile.displayName.slice(0, 60),
            receiverUid,
            receiverName,
            roomId,
            giftId: giftSpec.id,
            giftName: scaledName,
            giftIcon: giftSpec.icon,
            diamondCost: totalDiamonds,
            creatorShare: totalBeans,
            status: 'completed',
            txType: 'gift',
            createdAtIso: nowIso,
          },
          { exists: false }
        )
      );

      // 4. Sender & Receiver Wallet Ledger entries
      writes.push(
        createSetWrite(
          `walletTransactions/wt_out_${txId}`,
          {
            id: `wt_out_${txId}`,
            uid: identity.uid,
            type: 'gift_sent',
            amountDiamonds: -totalDiamonds,
            title: `Sent ${giftSpec.icon} ${scaledName} to ${receiverName}`.slice(0, 160),
            referenceId: txId,
            createdAtIso: nowIso,
          },
          { exists: false }
        )
      );
      writes.push(
        createSetWrite(
          `walletTransactions/wt_in_${txId}`,
          {
            id: `wt_in_${txId}`,
            uid: receiverUid,
            type: 'gift_received',
            amountDiamonds: totalBeans,
            title: `Received ${giftSpec.icon} ${scaledName} from ${senderProfile.displayName} (+${totalBeans} Beans)`.slice(
              0,
              160
            ),
            referenceId: txId,
            createdAtIso: nowIso,
          },
          { exists: false }
        )
      );

      // 5. Room diamondScore + Real-Time Heat Score (+1 per coin) + Daily Tasks (atomic Beans + deduped unique givers)
      let isNewGiverToday = false;
      if (roomPath && roomDoc) {
        writes.push(
          createPatchWrite(
            roomPath,
            { updatedAtIso: nowIso },
            [
              { fieldPath: 'diamondScore', increment: totalDiamonds },
              { fieldPath: 'heat_score', increment: totalDiamonds },
              { fieldPath: 'updatedAt', serverTimestamp: true },
            ],
            true
          )
        );

        isNewGiverToday = !giverDedupDoc;
        if (dailyTaskPath) {
          if (dailyTaskDoc) {
            const transforms: Array<{ fieldPath: string; increment?: number }> = [
              { fieldPath: 'beans_received', increment: totalBeans },
            ];
            if (isNewGiverToday) {
              transforms.push({ fieldPath: 'unique_givers_count', increment: 1 });
            }
            writes.push(
              createPatchWrite(
                dailyTaskPath,
                { updatedAtIso: nowIso },
                transforms,
                true
              )
            );
          } else {
            writes.push(
              createSetWrite(
                dailyTaskPath,
                {
                  dateKey,
                  roomId,
                  hostUid: roomHostUid,
                  beans_received: totalBeans,
                  unique_givers_count: 1,
                  unique_guests_count: 0,
                  heart_count: 0,
                  hostRewardClaimed: false,
                  participantClaimsCount: 0,
                  updatedAtIso: nowIso,
                },
                { exists: false }
              )
            );
          }
        }

        if (giverDedupPath && isNewGiverToday) {
          writes.push(
            createSetWrite(
              giverDedupPath,
              {
                uid: identity.uid,
                roomId,
                dateKey,
                firstGiftAtIso: nowIso,
              },
              { exists: false }
            )
          );
        }

        writes.push(
          createSetWrite(
            `liveRooms/${roomId}/messages/msg_${txId}`,
            {
              roomId,
              senderUid: identity.uid,
              senderName: senderProfile.displayName.slice(0, 60),
              senderRole: member.familyRole,
              text: `sent ${giftSpec.icon} ${scaledName} (+${totalDiamonds}💎) to ${receiverName}!`.slice(
                0,
                400
              ),
              type: 'gift',
              giftId: giftSpec.id,
              giftName: scaledName,
              giftIcon: giftSpec.icon,
              giftDiamonds: totalDiamonds,
              giftTxId: txId,
              receiverName,
            },
            { exists: false, serverTimestampField: 'createdAt' }
          )
        );
      }

      // 6. Active PK Battle score increment
      if (pkPath && pkDoc && String(pkDoc.status || '') === 'active') {
        if (String(pkDoc.challengerUid || '') === receiverUid) {
          writes.push(
            createPatchWrite(
              pkPath,
              { updatedAtIso: nowIso },
              [{ fieldPath: 'challengerScore', increment: totalDiamonds }],
              true
            )
          );
        } else if (String(pkDoc.opponentUid || '') === receiverUid) {
          writes.push(
            createPatchWrite(
              pkPath,
              { updatedAtIso: nowIso },
              [{ fieldPath: 'opponentScore', increment: totalDiamonds }],
              true
            )
          );
        }
      }

      // 7. Recipient Notification
      writes.push(
        createSetWrite(
          `notifications/notif_${txId}`,
          {
            recipientUid: receiverUid,
            senderUid: identity.uid,
            type: 'gift',
            title: `Received ${giftSpec.icon} ${scaledName}!`.slice(0, 120),
            body: `${senderProfile.displayName} sent you ${scaledName} (+${totalBeans} Beans earned).`.slice(
              0,
              240
            ),
            linkSection: 'wallet',
            linkTargetId: txId,
            read: false,
          },
          { exists: false, serverTimestampField: 'createdAt' }
        )
      );

      // 8. Atomic Leaderboard Updates (Popularity, Rich, and Region/Room Ranks across Hourly/Daily/Weekly)
      const seenPeriodPaths = new Set<string>();
      for (const item of rankingPlan) {
        if (!seenPeriodPaths.has(item.periodPath)) {
          seenPeriodPaths.add(item.periodPath);
          const existingPeriod = rankingDocsMap.get(item.periodPath);
          if (!existingPeriod) {
            writes.push(
              createSetWrite(
                item.periodPath,
                {
                  id: item.periodDocId,
                  category: item.target.category,
                  period: item.period,
                  periodKey: item.window.periodKey,
                  scopeId: item.target.scopeId,
                  regionId: item.target.regionId,
                  startsAtMs: item.window.startsAtMs,
                  endsAtMs: item.window.endsAtMs,
                  status: 'active',
                  updatedAtIso: nowIso,
                },
                { exists: false }
              )
            );
          } else {
            writes.push(
              createPatchWrite(
                item.periodPath,
                { updatedAtIso: nowIso },
                undefined,
                true
              )
            );
          }
        }

        const existingEntry = rankingDocsMap.get(item.entryPath);
        if (existingEntry) {
          const entryTransforms: Array<{ fieldPath: string; increment?: number }> = [
            { fieldPath: 'score', increment: item.target.points },
            { fieldPath: 'giftContributionDiamonds', increment: totalDiamonds },
            { fieldPath: 'giftCount', increment: 1 },
          ];
          if (item.target.beans > 0) {
            entryTransforms.push({ fieldPath: 'beansEarned', increment: item.target.beans });
          }
          writes.push(
            createPatchWrite(
              item.entryPath,
              { updatedAtIso: nowIso },
              entryTransforms,
              true
            )
          );
        } else {
          const isRoomEntry = item.target.entryType === 'room';
          const prof =
            item.target.category === 'popularity'
              ? receiverProfile
              : item.target.category === 'rich'
                ? senderProfile
                : {
                    username: String(hostDir?.username || receiverProfile.username || 'host'),
                    displayName: roomTitle,
                    avatarUrl: roomHostAvatar,
                    userLevel: Math.max(1, Number(hostDir?.userLevel ?? receiverProfile.userLevel) || 1),
                    vipLevel: Math.max(0, Number(hostDir?.vipLevel ?? receiverProfile.vipLevel) || 0),
                  };

          writes.push(
            createSetWrite(
              item.entryPath,
              {
                id: item.entryDocId,
                periodDocId: item.periodDocId,
                category: item.target.category,
                period: item.period,
                periodKey: item.window.periodKey,
                scopeId: item.target.scopeId,
                regionId: isRoomEntry ? effectiveRegion : item.target.regionId,
                entryType: item.target.entryType,
                uid: item.target.entryKey,
                username: prof.username,
                displayName: isRoomEntry ? roomTitle : prof.displayName,
                avatarUrl: isRoomEntry ? roomHostAvatar : prof.avatarUrl,
                roomId: item.target.roomId,
                roomName: isRoomEntry ? roomTitle : '',
                roomThumbnail: isRoomEntry ? roomHostAvatar : '',
                hostUid: isRoomEntry ? roomHostUid : '',
                hostName: isRoomEntry ? roomHostName : '',
                regionLabel: isRoomEntry ? getRegionDisplayLabel(effectiveRegion) : '',
                userLevel: prof.userLevel,
                vipLevel: prof.vipLevel,
                score: item.target.points,
                beansEarned: item.target.beans,
                giftContributionDiamonds: totalDiamonds,
                giftCount: 1,
                updatedAtIso: nowIso,
              },
              { exists: false }
            )
          );
        }

        writes.push(
          createSetWrite(
            `rankingContributions/${item.contribDocId}`,
            {
              id: item.contribDocId,
              category: item.target.category,
              period: item.period,
              periodKey: item.window.periodKey,
              scopeId: item.target.scopeId,
              regionId: item.target.regionId,
              sourceType: 'gift',
              txId,
              uid: item.target.entryKey,
              targetUid: receiverUid,
              roomId: item.target.roomId,
              points: item.target.points,
              diamondValue: totalDiamonds,
              beansValue: item.target.beans,
              verified: true,
              createdAtIso: nowIso,
            },
            { exists: false }
          )
        );
      }

      await ctx.commit(writes);

      return {
        receiverName,
        isNewGiverToday,
        senderProfile,
        receiverProfile,
        roomSummary: roomDoc
          ? {
              id: roomId,
              title: roomTitle,
              hostUid: roomHostUid,
              hostName: roomHostName,
              hostAvatar: roomHostAvatar,
              category: String(roomDoc.category || ''),
              regionId: effectiveRegion,
              isActive: Boolean(roomDoc.isActive),
              activeEventTitle: String(roomDoc.activeEventTitle || ''),
            }
          : undefined,
      };
    });

    const verifiedTx = {
      id: txId,
      senderUid: identity.uid,
      senderName: committedInfo.senderProfile.displayName.slice(0, 60),
      receiverUid,
      receiverName: committedInfo.receiverName,
      roomId,
      giftId: giftSpec.id,
      giftName: scaledName,
      giftIcon: giftSpec.icon,
      diamondCost: totalDiamonds,
      creatorShare: totalBeans,
      txType: 'gift',
      status: 'completed',
      createdAtIso: nowIso,
    };

    // Reflect immediately in live SSE leaderboard cache + Express discovery feed
    await deps
      .applyGiftToRankings(verifiedTx, {
        senderProfile: committedInfo.senderProfile,
        receiverProfile: committedInfo.receiverProfile,
        roomSummary: committedInfo.roomSummary,
      })
      .catch(() => {});

    discoveryAndPkEngine.recordGiftEvent({
      roomId,
      receiverUid,
      diamondCost: totalDiamonds,
      pkBattleId,
    });

    return {
      transaction: verifiedTx,
      dateKey,
      isNewGiverToday: committedInfo.isNewGiverToday,
    };
  }

  async function recordHeatEvent(
    identity: VerifiedMemberIdentity,
    roomId: string,
    body: Record<string, unknown>
  ): Promise<{
    ok: boolean;
    eventType: 'chat' | 'guest_seat_join' | 'share';
    addedHeat: number;
    uniqueGuestIncremented: boolean;
    deduplicated: boolean;
    cooldownRemainingMs: number;
  }> {
    const callerMember = await deps.verifyMember(identity);
    const cleanRoomId = roomId.trim();
    if (!VALID_ID_RE.test(cleanRoomId)) {
      throw new HttpError(400, 'Valid roomId is required.');
    }

    const rawType = String(body.eventType || '').trim();
    const eventType: 'chat' | 'guest_seat_join' | 'share' | null =
      rawType === 'chat'
        ? 'chat'
        : rawType === 'guest_seat_join'
          ? 'guest_seat_join'
          : rawType === 'share'
            ? 'share'
            : null;
    if (!eventType) {
      throw new HttpError(400, 'Unsupported heat eventType.');
    }

    const refNow = getNow();
    const nowIso = new Date(refNow).toISOString();
    const dateKey = getAuthoritativeManilaWindow('daily', refNow).periodKey;

    if (eventType === 'chat' || eventType === 'share') {
      const cdKey = `${cleanRoomId}:${identity.uid}:${eventType}`;
      const cooldownMs =
        eventType === 'chat' ? HEAT_COOLDOWN_MS.chat : HEAT_COOLDOWN_MS.share;
      const lastAt = chatShareCooldownMap.get(cdKey) ?? 0;
      const elapsed = refNow - lastAt;
      if (elapsed < cooldownMs) {
        return {
          ok: true,
          eventType,
          addedHeat: 0,
          uniqueGuestIncremented: false,
          deduplicated: false,
          cooldownRemainingMs: cooldownMs - elapsed,
        };
      }

      const deltaHeat =
        eventType === 'chat' ? HEAT_WEIGHTS.chatMessage : HEAT_WEIGHTS.roomShare;

      if (canRunAtomicTransactions) {
        await deps.runAtomicTransaction(async (ctx) => {
          const roomPath = `liveRooms/${cleanRoomId}`;
          const docsMap = await ctx.batchGet([roomPath]);
          const roomDoc = docsMap.get(roomPath);
          if (!roomDoc || !roomDoc.isActive) {
            throw new HttpError(404, 'Active live room not found.');
          }

          await ctx.commit([
            createPatchWrite(
              roomPath,
              { updatedAtIso: nowIso },
              [
                { fieldPath: 'heat_score', increment: deltaHeat },
                { fieldPath: 'updatedAt', serverTimestamp: true },
              ],
              true
            ),
          ]);
        });
      }

      discoveryAndPkEngine.recordEngagementEvent({
        roomId: cleanRoomId,
        delta: deltaHeat,
      });

      chatShareCooldownMap.set(cdKey, refNow);
      if (chatShareCooldownMap.size > 5000) {
        const firstKey = chatShareCooldownMap.keys().next().value;
        if (firstKey) chatShareCooldownMap.delete(firstKey);
      }

      return {
        ok: true,
        eventType,
        addedHeat: deltaHeat,
        uniqueGuestIncremented: false,
        deduplicated: false,
        cooldownRemainingMs: 0,
      };
    }

    // guest_seat_join: deduplicate per Manila day by (roomId, YYYY-MM-DD, targetGuestUid)
    const requestedGuestUid =
      typeof body.guestUid === 'string' && VALID_ID_RE.test(body.guestUid.trim())
        ? body.guestUid.trim()
        : '';

    if (!canRunAtomicTransactions) {
      const guestKey = `${cleanRoomId}:${dateKey}:guest:${requestedGuestUid || identity.uid}`;
      const deduplicated = fallbackGuestDedup.has(guestKey);
      if (!deduplicated) {
        fallbackGuestDedup.add(guestKey);
        discoveryAndPkEngine.recordEngagementEvent({
          roomId: cleanRoomId,
          delta: HEAT_WEIGHTS.guestSeatJoin,
        });
      }
      return {
        ok: true,
        eventType: 'guest_seat_join',
        addedHeat: deduplicated ? 0 : HEAT_WEIGHTS.guestSeatJoin,
        uniqueGuestIncremented: !deduplicated,
        deduplicated,
        cooldownRemainingMs: 0,
      };
    }

    const outcome = await deps.runAtomicTransaction(async (ctx) => {
      const roomPath = `liveRooms/${cleanRoomId}`;
      const roomDocs = await ctx.batchGet([roomPath]);
      const roomDoc = roomDocs.get(roomPath);

      if (!roomDoc || !roomDoc.isActive) {
        throw new HttpError(404, 'Active live room not found.');
      }

      const hostUid = String(roomDoc.hostUid || '');
      const roomAdminUids = Array.isArray(roomDoc.roomAdminUids)
        ? roomDoc.roomAdminUids.map(String)
        : [];
      const canDelegateGuestUid =
        callerMember.isAdmin ||
        hostUid === identity.uid ||
        roomAdminUids.includes(identity.uid);
      const targetGuestUid =
        requestedGuestUid && canDelegateGuestUid ? requestedGuestUid : identity.uid;

      if (hostUid === targetGuestUid) {
        return {
          addedHeat: 0,
          uniqueGuestIncremented: false,
          deduplicated: true,
        };
      }

      const dailyTaskPath = `liveRooms/${cleanRoomId}/daily_tasks/${dateKey}`;
      const guestDedupPath = `liveRooms/${cleanRoomId}/daily_tasks/${dateKey}/guests/${targetGuestUid}`;
      const docsMap = await ctx.batchGet([dailyTaskPath, guestDedupPath]);
      const dailyTaskDoc = docsMap.get(dailyTaskPath);
      const guestDedupDoc = docsMap.get(guestDedupPath);

      if (guestDedupDoc) {
        return {
          addedHeat: 0,
          uniqueGuestIncremented: false,
          deduplicated: true,
        };
      }

      const writes: FirestoreRestWriteOp[] = [
        createPatchWrite(
          roomPath,
          { updatedAtIso: nowIso },
          [
            { fieldPath: 'heat_score', increment: HEAT_WEIGHTS.guestSeatJoin },
            { fieldPath: 'updatedAt', serverTimestamp: true },
          ],
          true
        ),
        createSetWrite(
          guestDedupPath,
          {
            uid: targetGuestUid,
            roomId: cleanRoomId,
            dateKey,
            firstJoinedAtIso: nowIso,
          },
          { exists: false }
        ),
      ];

      if (dailyTaskDoc) {
        writes.push(
          createPatchWrite(
            dailyTaskPath,
            { updatedAtIso: nowIso },
            [{ fieldPath: 'unique_guests_count', increment: 1 }],
            true
          )
        );
      } else {
        writes.push(
          createSetWrite(
            dailyTaskPath,
            {
              dateKey,
              roomId: cleanRoomId,
              hostUid,
              beans_received: 0,
              unique_givers_count: 0,
              unique_guests_count: 1,
              heart_count: 0,
              hostRewardClaimed: false,
              participantClaimsCount: 0,
              updatedAtIso: nowIso,
            },
            { exists: false }
          )
        );
      }

      await ctx.commit(writes);
      return {
        addedHeat: HEAT_WEIGHTS.guestSeatJoin,
        uniqueGuestIncremented: true,
        deduplicated: false,
      };
    });

    if (outcome.addedHeat > 0) {
      discoveryAndPkEngine.recordEngagementEvent({
        roomId: cleanRoomId,
        delta: outcome.addedHeat,
      });
    }

    return {
      ok: true,
      eventType: 'guest_seat_join',
      addedHeat: outcome.addedHeat,
      uniqueGuestIncremented: outcome.uniqueGuestIncremented,
      deduplicated: outcome.deduplicated,
      cooldownRemainingMs: 0,
    };
  }

  async function recordRoomHearts(
    identity: VerifiedMemberIdentity,
    roomId: string,
    body: Record<string, unknown>
  ): Promise<{ ok: boolean; count: number; dateKey: string }> {
    await deps.verifyMember(identity);
    const cleanRoomId = roomId.trim();
    if (!VALID_ID_RE.test(cleanRoomId)) {
      throw new HttpError(400, 'Valid roomId is required.');
    }
    const rawCount = Math.round(Number(body.count ?? 1));
    const count = Math.min(250, Math.max(1, Number.isFinite(rawCount) ? rawCount : 1));

    const refNow = getNow();
    const nowIso = new Date(refNow).toISOString();
    const dateKey = getAuthoritativeManilaWindow('daily', refNow).periodKey;
    const roomPath = `liveRooms/${cleanRoomId}`;
    const dailyTaskPath = `liveRooms/${cleanRoomId}/daily_tasks/${dateKey}`;

    if (!canRunAtomicTransactions) {
      discoveryAndPkEngine.recordEngagementEvent({
        roomId: cleanRoomId,
        delta: count,
      });
      return { ok: true, count, dateKey };
    }

    await deps.runAtomicTransaction(async (ctx) => {
      const docsMap = await ctx.batchGet([roomPath, dailyTaskPath]);
      const roomDoc = docsMap.get(roomPath);
      const dailyTaskDoc = docsMap.get(dailyTaskPath);
      if (!roomDoc || !roomDoc.isActive) {
        throw new HttpError(404, 'Active live room not found.');
      }

      const writes: FirestoreRestWriteOp[] = [
        createPatchWrite(
          roomPath,
          { updatedAtIso: nowIso },
          [
            { fieldPath: 'heartCount', increment: count },
            { fieldPath: 'updatedAt', serverTimestamp: true },
          ],
          true
        ),
      ];

      if (dailyTaskDoc) {
        writes.push(
          createPatchWrite(
            dailyTaskPath,
            { updatedAtIso: nowIso },
            [{ fieldPath: 'heart_count', increment: count }],
            true
          )
        );
      } else {
        writes.push(
          createSetWrite(
            dailyTaskPath,
            {
              dateKey,
              roomId: cleanRoomId,
              hostUid: String(roomDoc.hostUid || ''),
              beans_received: 0,
              unique_givers_count: 0,
              unique_guests_count: 0,
              heart_count: count,
              hostRewardClaimed: false,
              participantClaimsCount: 0,
              updatedAtIso: nowIso,
            },
            { exists: false }
          )
        );
      }

      await ctx.commit(writes);
    });

    discoveryAndPkEngine.recordEngagementEvent({
      roomId: cleanRoomId,
      delta: count,
    });

    return { ok: true, count, dateKey };
  }

  async function getRoomDailyTaskState(
    identity: VerifiedMemberIdentity,
    roomId: string
  ) {
    await deps.verifyMember(identity);
    const cleanRoomId = roomId.trim();
    if (!VALID_ID_RE.test(cleanRoomId)) {
      throw new HttpError(400, 'Valid roomId is required.');
    }

    const token = (await deps.getAuthToken(identity.rawToken)) || identity.rawToken;
    const refNow = getNow();
    const dateKey = getAuthoritativeManilaWindow('daily', refNow).periodKey;
    const dailyTaskPath = `liveRooms/${cleanRoomId}/daily_tasks/${dateKey}`;
    const giverPath = `${dailyTaskPath}/givers/${identity.uid}`;
    const guestPath = `${dailyTaskPath}/guests/${identity.uid}`;
    const claimPath = `${dailyTaskPath}/claims/${identity.uid}`;

    const [roomDoc, taskDoc, giverDoc, guestDoc, claimDoc] = await Promise.all([
      deps.fetchDoc(`liveRooms/${cleanRoomId}`, token).catch(() => null),
      deps.fetchDoc(dailyTaskPath, token).catch(() => null),
      deps.fetchDoc(giverPath, token).catch(() => null),
      deps.fetchDoc(guestPath, token).catch(() => null),
      deps.fetchDoc(claimPath, token).catch(() => null),
    ]);

    const hostUid = String(roomDoc?.hostUid || '');
    const beansReceived = Math.max(0, Number(taskDoc?.beans_received ?? 0));
    const uniqueGiversCount = Math.max(0, Number(taskDoc?.unique_givers_count ?? 0));
    const uniqueGuestsCount = Math.max(0, Number(taskDoc?.unique_guests_count ?? 0));
    const heartCount = Math.max(0, Number(taskDoc?.heart_count ?? 0));

    return {
      dateKey,
      roomId: cleanRoomId,
      hostUid,
      beansReceived,
      uniqueGiversCount,
      uniqueGuestsCount,
      heartCount,
      hostRewardClaimed: Boolean(taskDoc?.hostRewardClaimed),
      hostRewardClaimedAtIso:
        typeof taskDoc?.hostRewardClaimedAtIso === 'string'
          ? taskDoc.hostRewardClaimedAtIso
          : undefined,
      participantClaimsCount: Math.max(0, Number(taskDoc?.participantClaimsCount ?? 0)),
      participantRewardClaimedByViewer: Boolean(claimDoc),
      viewerIsEligibleParticipant:
        hostUid !== identity.uid && Boolean(giverDoc || guestDoc),
      updatedAtIso:
        typeof taskDoc?.updatedAtIso === 'string' ? taskDoc.updatedAtIso : undefined,
      serverNowMs: refNow,
    };
  }

  async function claimRoomDailyTaskReward(
    identity: VerifiedMemberIdentity,
    roomId: string,
    body: Record<string, unknown>
  ): Promise<{
    ok: boolean;
    rewardType: 'room' | 'participant';
    rewardDiamonds: number;
    dateKey: string;
  }> {
    await deps.verifyMember(identity);
    const cleanRoomId = roomId.trim();
    if (!VALID_ID_RE.test(cleanRoomId)) {
      throw new HttpError(400, 'Valid roomId is required.');
    }

    const rewardType =
      body.rewardType === 'room'
        ? 'room'
        : body.rewardType === 'participant'
          ? 'participant'
          : null;
    if (!rewardType) {
      throw new HttpError(400, 'rewardType must be "room" or "participant".');
    }

    const refNow = getNow();
    const nowIso = new Date(refNow).toISOString();
    const dateKey = getAuthoritativeManilaWindow('daily', refNow).periodKey;
    const roomPath = `liveRooms/${cleanRoomId}`;
    const dailyTaskPath = `liveRooms/${cleanRoomId}/daily_tasks/${dateKey}`;
    const giverPath = `${dailyTaskPath}/givers/${identity.uid}`;
    const guestPath = `${dailyTaskPath}/guests/${identity.uid}`;
    const claimPath = `${dailyTaskPath}/claims/${identity.uid}`;
    const walletPath = `wallets/${identity.uid}`;

    const rewardDiamonds =
      rewardType === 'room' ? ROOM_REWARD_DIAMONDS : PARTICIPANT_REWARD_DIAMONDS;

    await deps.runAtomicTransaction(async (ctx) => {
      const docsMap = await ctx.batchGet([
        roomPath,
        dailyTaskPath,
        giverPath,
        guestPath,
        claimPath,
        walletPath,
      ]);

      const roomDoc = docsMap.get(roomPath);
      const taskDoc = docsMap.get(dailyTaskPath);
      const giverDoc = docsMap.get(giverPath);
      const guestDoc = docsMap.get(guestPath);
      const claimDoc = docsMap.get(claimPath);
      const walletDoc = docsMap.get(walletPath);

      if (!roomDoc) {
        throw new HttpError(404, 'Live room not found.');
      }

      const hostUid = String(roomDoc.hostUid || '');
      const beansReceived = Math.max(0, Number(taskDoc?.beans_received ?? 0));
      const uniqueGiversCount = Math.max(0, Number(taskDoc?.unique_givers_count ?? 0));
      const uniqueGuestsCount = Math.max(0, Number(taskDoc?.unique_guests_count ?? 0));
      const heartCount = Math.max(0, Number(taskDoc?.heart_count ?? 0));

      const stars = computeDailyTaskStars({
        beansReceived,
        uniqueGiversCount,
        uniqueGuestsCount,
        heartCount,
      });

      const writes: FirestoreRestWriteOp[] = [];
      const txId = `tx_dt_${rewardType}_${cleanRoomId}_${dateKey}_${identity.uid}`;

      if (rewardType === 'room') {
        if (hostUid !== identity.uid) {
          throw new HttpError(403, 'Only the room host can claim the daily Room Reward.');
        }
        if (stars < ROOM_REWARD_STARS_REQUIRED) {
          throw new HttpError(
            400,
            `Reach ${ROOM_REWARD_STARS_REQUIRED} daily room stars before claiming the Room Reward (${stars}/${ROOM_REWARD_STARS_REQUIRED}).`
          );
        }
        if (taskDoc?.hostRewardClaimed === true) {
          throw new HttpError(400, "Today's Room Reward has already been claimed by the host.");
        }

        if (taskDoc) {
          writes.push(
            createPatchWrite(
              dailyTaskPath,
              {
                hostRewardClaimed: true,
                hostRewardClaimedAtIso: nowIso,
                updatedAtIso: nowIso,
              },
              undefined,
              true
            )
          );
        } else {
          writes.push(
            createSetWrite(
              dailyTaskPath,
              {
                dateKey,
                roomId: cleanRoomId,
                hostUid,
                beans_received: beansReceived,
                unique_givers_count: uniqueGiversCount,
                unique_guests_count: uniqueGuestsCount,
                heart_count: heartCount,
                hostRewardClaimed: true,
                hostRewardClaimedAtIso: nowIso,
                participantClaimsCount: 0,
                updatedAtIso: nowIso,
              },
              { exists: false }
            )
          );
        }
      } else {
        if (hostUid === identity.uid) {
          throw new HttpError(400, 'Room hosts claim the Host Room Reward instead of Participant Reward.');
        }
        if (stars < PARTICIPANT_REWARD_STARS_REQUIRED) {
          throw new HttpError(
            400,
            `Room must reach ${PARTICIPANT_REWARD_STARS_REQUIRED} stars to unlock Participant Rewards (${stars}/${PARTICIPANT_REWARD_STARS_REQUIRED}).`
          );
        }
        if (!giverDoc && !guestDoc) {
          throw new HttpError(
            403,
            'Send a gift or take a guest seat in this room today to qualify for the Participant Reward.'
          );
        }
        if (claimDoc) {
          throw new HttpError(
            400,
            'You have already claimed your Participant Reward for this room today.'
          );
        }

        writes.push(
          createSetWrite(
            claimPath,
            {
              uid: identity.uid,
              roomId: cleanRoomId,
              dateKey,
              rewardDiamonds,
              claimedAtIso: nowIso,
            },
            { exists: false }
          )
        );

        if (taskDoc) {
          writes.push(
            createPatchWrite(
              dailyTaskPath,
              { updatedAtIso: nowIso },
              [{ fieldPath: 'participantClaimsCount', increment: 1 }],
              true
            )
          );
        } else {
          writes.push(
            createSetWrite(
              dailyTaskPath,
              {
                dateKey,
                roomId: cleanRoomId,
                hostUid,
                beans_received: beansReceived,
                unique_givers_count: uniqueGiversCount,
                unique_guests_count: uniqueGuestsCount,
                heart_count: heartCount,
                hostRewardClaimed: false,
                participantClaimsCount: 1,
                updatedAtIso: nowIso,
              },
              { exists: false }
            )
          );
        }
      }

      if (walletDoc) {
        writes.push(
          createPatchWrite(
            walletPath,
            { lastTxId: txId, updatedAtIso: nowIso },
            [{ fieldPath: 'diamondBalance', increment: rewardDiamonds }],
            true
          )
        );
      } else {
        writes.push(
          createSetWrite(
            walletPath,
            {
              uid: identity.uid,
              diamondBalance: rewardDiamonds,
              earningsDiamonds: 0,
              totalRecharged: 0,
              totalSpent: 0,
              lastTxId: txId,
              updatedAtIso: nowIso,
            },
            { exists: false }
          )
        );
      }

      writes.push(
        createSetWrite(
          `walletTransactions/${txId}`,
          {
            id: txId,
            uid: identity.uid,
            type: 'mission_reward',
            amountDiamonds: rewardDiamonds,
            title:
              rewardType === 'room'
                ? 'Daily Room Reward (Host Spotlight)'
                : 'Daily Room Participant Reward',
            referenceId: `${cleanRoomId}_${dateKey}`,
            createdAtIso: nowIso,
          },
          { exists: false }
        )
      );

      await ctx.commit(writes);
    });

    return {
      ok: true,
      rewardType,
      rewardDiamonds,
      dateKey,
    };
  }

  async function claimMissionAtomic(
    identity: VerifiedMemberIdentity,
    body: Record<string, unknown>
  ): Promise<{
    ok: boolean;
    entryId: string;
    rewardDiamonds: number;
    rewardXp: number;
  }> {
    await deps.verifyMember(identity);
    const missionId = typeof body.missionId === 'string' ? body.missionId.trim() : '';
    const mission = AUTHORITATIVE_MISSIONS.get(missionId);
    if (!mission) {
      throw new HttpError(400, 'Unknown mission ID.');
    }

    const refNow = getNow();
    const nowIso = new Date(refNow).toISOString();
    const entryId = getManilaMissionEntryId(identity.uid, mission, refNow);
    const missionPath = `userMissions/${entryId}`;
    const walletPath = `wallets/${identity.uid}`;
    const userPath = `users/${identity.uid}`;
    const dirPath = `memberDirectory/${identity.uid}`;
    const txId = `tx_mis_${entryId}`;

    await deps.runAtomicTransaction(async (ctx) => {
      const docsMap = await ctx.batchGet([missionPath, walletPath, userPath, dirPath]);
      const missionDoc = docsMap.get(missionPath);
      const walletDoc = docsMap.get(walletPath);
      const userDoc = docsMap.get(userPath);
      const dirDoc = docsMap.get(dirPath);

      if (missionDoc && missionDoc.claimed === true) {
        throw new HttpError(
          400,
          'You have already claimed this mission reward for this period.'
        );
      }

      const writes: FirestoreRestWriteOp[] = [
        createSetWrite(
          missionPath,
          {
            id: entryId,
            uid: identity.uid,
            missionId: mission.id,
            progress: mission.targetCount,
            rewardXp: mission.rewardXp,
            claimed: true,
            claimedAtIso: nowIso,
          },
          { exists: false }
        ),
        createSetWrite(
          `walletTransactions/${txId}`,
          {
            id: txId,
            uid: identity.uid,
            type: 'mission_reward',
            amountDiamonds: mission.rewardDiamonds,
            title: `Mission Reward: ${mission.title}`,
            referenceId: mission.id,
            createdAtIso: nowIso,
          },
          { exists: false }
        ),
      ];

      if (walletDoc) {
        writes.push(
          createPatchWrite(
            walletPath,
            { lastTxId: txId, updatedAtIso: nowIso },
            [{ fieldPath: 'diamondBalance', increment: mission.rewardDiamonds }],
            true
          )
        );
      } else {
        writes.push(
          createSetWrite(
            walletPath,
            {
              uid: identity.uid,
              diamondBalance: mission.rewardDiamonds,
              earningsDiamonds: 0,
              totalRecharged: 0,
              totalSpent: 0,
              lastTxId: txId,
              updatedAtIso: nowIso,
            },
            { exists: false }
          )
        );
      }

      if (mission.rewardXp > 0 && userDoc) {
        const currXp = Math.max(0, Math.round(Number(userDoc.xp ?? 0)));
        const nextXp = currXp + mission.rewardXp;
        const nextLevel = Math.max(
          Math.max(1, Math.round(Number(userDoc.userLevel ?? 1))),
          computeLevelFromXp(nextXp)
        );
        writes.push(
          createPatchWrite(
            userPath,
            { xp: nextXp, userLevel: nextLevel },
            [
              { fieldPath: 'updatedAt', serverTimestamp: true },
              { fieldPath: 'lastActive', serverTimestamp: true },
            ],
            true
          )
        );
        if (dirDoc) {
          writes.push(
            createPatchWrite(
              dirPath,
              { xp: nextXp, userLevel: nextLevel },
              [
                { fieldPath: 'updatedAt', serverTimestamp: true },
                { fieldPath: 'lastActive', serverTimestamp: true },
              ],
              true
            )
          );
        }
      }

      await ctx.commit(writes);
    });

    return {
      ok: true,
      entryId,
      rewardDiamonds: mission.rewardDiamonds,
      rewardXp: mission.rewardXp,
    };
  }

  async function getLiveHeatList(identity: VerifiedMemberIdentity, limitCount = 50) {
    const feed = await discoveryAndPkEngine.getDiscoveryFeed(identity, {
      tab: 'popular',
      category: 'All',
    });

    const list = feed.rooms
      .slice(0, Math.min(100, Math.max(1, limitCount)))
      .map((r) => ({
        id: r.id,
        hostUid: r.hostUid,
        hostName: r.hostName,
        avatar: r.hostAvatar || r.coverUrl || '/hiraya-emblem.svg',
        title: r.title || r.category || 'Live Room',
        heatScore: r.heatScore,
        diamondScore: r.diamondScore,
        heartCount: r.heartCount,
        peakViewers: r.peakViewers,
      }));

    return {
      rooms: list,
      serverNowMs: feed.serverNowMs,
    };
  }

  async function adminAdjustWalletAtomic(
    identity: VerifiedMemberIdentity,
    body: Record<string, unknown>
  ): Promise<{ ok: boolean; newBalance: number; txId: string }> {
    const member = await deps.verifyMember(identity);
    if (!member.isAdmin) {
      throw new HttpError(403, 'Only administrators can adjust member wallets.');
    }

    const targetUid = typeof body.targetUid === 'string' ? body.targetUid.trim() : '';
    const deltaDiamonds = Math.round(Number(body.deltaDiamonds ?? 0));
    const reason =
      typeof body.reason === 'string' ? body.reason.trim().slice(0, 120) : '';

    if (!VALID_ID_RE.test(targetUid)) {
      throw new HttpError(400, 'Valid targetUid is required.');
    }
    if (!Number.isFinite(deltaDiamonds) || deltaDiamonds === 0 || Math.abs(deltaDiamonds) > 1_000_000) {
      throw new HttpError(400, 'deltaDiamonds must be a non-zero integer within bounds.');
    }

    const refNow = getNow();
    const nowIso = new Date(refNow).toISOString();
    const txId = `tx_adj_${refNow.toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
    const walletPath = `wallets/${targetUid}`;

    const result = await deps.runAtomicTransaction(async (ctx) => {
      const docsMap = await ctx.batchGet([walletPath]);
      const wDoc = docsMap.get(walletPath);
      const currBal = Math.max(0, Math.round(Number(wDoc?.diamondBalance ?? 0)));
      const nextBal = Math.max(0, currBal + deltaDiamonds);

      await ctx.commit([
        createSetWrite(walletPath, {
          uid: targetUid,
          diamondBalance: nextBal,
          earningsDiamonds: Math.max(0, Math.round(Number(wDoc?.earningsDiamonds ?? 0))),
          totalRecharged: Math.max(0, Math.round(Number(wDoc?.totalRecharged ?? 0))),
          totalSpent: Math.max(0, Math.round(Number(wDoc?.totalSpent ?? 0))),
          lastTxId: txId,
          updatedAtIso: nowIso,
        }),
        createSetWrite(
          `walletTransactions/${txId}`,
          {
            id: txId,
            uid: targetUid,
            type: 'admin_adjust',
            amountDiamonds: deltaDiamonds,
            title: reason || 'Admin Balance Adjustment',
            referenceId: identity.uid,
            createdAtIso: nowIso,
          },
          { exists: false }
        ),
      ]);

      return { ok: true, newBalance: nextBal, txId };
    });

    return result;
  }

  async function adminProcessWithdrawalAtomic(
    identity: VerifiedMemberIdentity,
    body: Record<string, unknown>
  ): Promise<{ ok: boolean; reqId: string; status: string }> {
    const member = await deps.verifyMember(identity);
    if (!member.isAdmin) {
      throw new HttpError(403, 'Only administrators can process creator withdrawals.');
    }

    const reqId = typeof body.reqId === 'string' ? body.reqId.trim() : '';
    const status =
      body.status === 'approved' || body.status === 'paid' || body.status === 'rejected'
        ? body.status
        : null;
    const adminNote =
      typeof body.adminNote === 'string' ? body.adminNote.trim().slice(0, 240) : '';

    if (!VALID_ID_RE.test(reqId)) {
      throw new HttpError(400, 'Valid reqId is required.');
    }
    if (!status) {
      throw new HttpError(400, 'status must be approved, paid, or rejected.');
    }

    const refNow = getNow();
    const nowIso = new Date(refNow).toISOString();
    const reqPath = `withdrawalRequests/${reqId}`;

    await deps.runAtomicTransaction(async (ctx) => {
      const reqMap = await ctx.batchGet([reqPath]);
      const reqDoc = reqMap.get(reqPath);
      if (!reqDoc) {
        throw new HttpError(404, 'Withdrawal request not found.');
      }

      const prevStatus = String(reqDoc.status || 'pending');
      const targetUid = String(reqDoc.uid || '');
      const deductDiamonds = Math.max(0, Math.round(Number(reqDoc.diamonds ?? 0)));
      const writes: FirestoreRestWriteOp[] = [
        createPatchWrite(
          reqPath,
          { status, adminNote, updatedAtIso: nowIso },
          undefined,
          true
        ),
      ];

      if (status === 'paid' && prevStatus !== 'paid' && targetUid && deductDiamonds > 0) {
        const walletPath = `wallets/${targetUid}`;
        const wMap = await ctx.batchGet([walletPath]);
        const wDoc = wMap.get(walletPath);
        if (wDoc) {
          const currentEarn = Math.max(0, Math.round(Number(wDoc.earningsDiamonds ?? 0)));
          writes.push(
            createPatchWrite(
              walletPath,
              {
                earningsDiamonds: Math.max(0, currentEarn - deductDiamonds),
                updatedAtIso: nowIso,
              },
              undefined,
              true
            )
          );
        }
        const txId = `tx_wd_${reqId}`;
        writes.push(
          createSetWrite(
            `walletTransactions/${txId}`,
            {
              id: txId,
              uid: targetUid,
              type: 'withdrawal',
              amountDiamonds: -deductDiamonds,
              title: 'Creator Earnings Cashout Paid (GCash)',
              referenceId: reqId,
              createdAtIso: nowIso,
            },
            { exists: false }
          )
        );
      }

      await ctx.commit(writes);
    });

    return { ok: true, reqId, status };
  }

  return {
    sendGiftAtomic,
    recordHeatEvent,
    recordRoomHearts,
    getRoomDailyTaskState,
    claimRoomDailyTaskReward,
    claimMissionAtomic,
    getLiveHeatList,
    adminAdjustWalletAtomic,
    adminProcessWithdrawalAtomic,
  };
}

export const economyEngine = createEconomyEngine();
