import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  isFirebaseClientConfigured,
} from '../firebase';
import {
  buildMissionEntryId,
  computeLevelFromXp,
} from '../utils/missionTracking';
import type {
  AdminAuditLog,
  DiamondPackage,
  GiftTransaction,
  HirayaEvent,
  MissionItem,
  ModerationQueueItem,
  PkBattle,
  PlatformSettings,
  RechargeOrder,
  ReportAppeal,
  UserAccount,
  UserMissionProgress,
  UserWarning,
  VirtualGiftItem,
  WalletAccount,
  WalletTransaction,
  WithdrawalRequest,
} from '../types/community';

export const DEFAULT_DIAMOND_PACKAGES: DiamondPackage[] = [
  { id: 'pkg_70', label: 'Starter Pack', diamonds: 70, bonusDiamonds: 0, amountPhp: 50, amountCentavos: 5000 },
  { id: 'pkg_350', label: 'Fan Pack', diamonds: 350, bonusDiamonds: 0, amountPhp: 200, amountCentavos: 20000, badge: 'Popular' },
  { id: 'pkg_700', label: 'Creator Support', diamonds: 700, bonusDiamonds: 0, amountPhp: 350, amountCentavos: 35000 },
  { id: 'pkg_1500', label: 'Royal Pack', diamonds: 1500, bonusDiamonds: 0, amountPhp: 700, amountCentavos: 70000, badge: 'Best Value' },
  { id: 'pkg_3500', label: 'Crown Elite', diamonds: 3500, bonusDiamonds: 0, amountPhp: 1500, amountCentavos: 150000 },
  { id: 'pkg_7000', label: 'HIRAYA Majesty', diamonds: 7000, bonusDiamonds: 0, amountPhp: 2500, amountCentavos: 250000, badge: 'VIP Choice' },
];

export const DEFAULT_VIRTUAL_GIFTS: VirtualGiftItem[] = [
  { id: 'gift_rose', name: 'Pinoy Rose', icon: '🌹', diamonds: 10, creatorShare: 7, tier: 'classic', animationType: 'sparkle' },
  { id: 'gift_heart', name: 'Kilig Heart', icon: '💜', diamonds: 25, creatorShare: 18, tier: 'classic', animationType: 'sparkle' },
  { id: 'gift_mic', name: 'Golden Mic', icon: '🎤', diamonds: 50, creatorShare: 35, tier: 'classic', animationType: 'burst' },
  { id: 'gift_rose_bouquet', name: 'Rose Bouquet', icon: '💐', diamonds: 99, creatorShare: 70, tier: 'premium', animationType: 'burst' },
  { id: 'gift_star', name: 'Lucky Star', icon: '🌟', diamonds: 120, creatorShare: 85, tier: 'premium', animationType: 'burst' },
  { id: 'gift_perfume', name: 'Manila Glam', icon: '✨', diamonds: 300, creatorShare: 210, tier: 'premium', animationType: 'burst' },
  { id: 'gift_crown', name: 'HIRAYA Crown', icon: '👑', diamonds: 700, creatorShare: 500, tier: 'royal', animationType: 'crown' },
  { id: 'gift_castle', name: 'Emerald Palace', icon: '🏰', diamonds: 1500, creatorShare: 1050, tier: 'royal', animationType: 'crown' },
  { id: 'gift_supercar', name: 'Super Car', icon: '🏎️', diamonds: 2500, creatorShare: 1750, tier: 'royal', animationType: 'crown' },
];

export const DEFAULT_MISSIONS: MissionItem[] = [
  {
    id: 'daily_live_watch',
    title: 'Watch Live for 30 min',
    description: 'Join any HIRAYA Live, Voice, or Video Room and support local creators.',
    rewardDiamonds: 50,
    rewardXp: 120,
    targetCount: 30,
    category: 'daily',
  },
  {
    id: 'daily_send_gifts',
    title: 'Send 3 Gifts',
    description: 'Show love in any live room or creator profile by sending virtual gifts.',
    rewardDiamonds: 100,
    rewardXp: 250,
    targetCount: 3,
    category: 'daily',
  },
  {
    id: 'weekly_follow_creators',
    title: 'Follow 5 Creators',
    description: 'Build your HIRAYA feed by following rising Filipino hosts.',
    rewardDiamonds: 50,
    rewardXp: 150,
    targetCount: 5,
    category: 'weekly',
  },
  {
    id: 'creator_go_live',
    title: 'Host a HIRAYA Room',
    description: 'Start a Live, Multi-guest, Voice, or Video room to connect with viewers.',
    rewardDiamonds: 80,
    rewardXp: 300,
    targetCount: 1,
    category: 'creator',
  },
];

export const DEFAULT_EVENTS: HirayaEvent[] = [
  {
    id: 'evt_lucky_star',
    title: 'Lucky Star Festival',
    subtitle: 'Special Event · Win Big Rewards & Top Creator Spotlights',
    badge: 'Special Event',
    endsAtLabel: '2d 12h 30m',
    rewardHighlight: 'Lucky Star Badge + Diamond Bonus',
    active: true,
    bannerUrl: '/assets/optimized/hiraya-hero-banner-v2.webp',
    bannerUrls: [
      '/assets/optimized/hiraya-hero-banner-v2.webp',
      '/assets/optimized/hiraya-hero-banner-slide2.webp',
    ],
  },
  {
    id: 'evt_manila_voices',
    title: 'Boses ng HIRAYA',
    subtitle: 'Weekly Acoustic & Chill Voice Room Showcase',
    badge: 'Voice Room',
    endsAtLabel: '5d 08h',
    rewardHighlight: 'VIP 30-Day Crest + Homepage Pin',
    active: true,
    bannerUrl: '/assets/optimized/hiraya-hero-banner-slide3.webp',
    bannerUrls: [
      '/assets/optimized/hiraya-hero-banner-slide3.webp',
      '/assets/optimized/hiraya-hero-banner-slide4.webp',
    ],
  },
];

// -----------------------------------------------------------------------------
// Wallet, Packages & PayMongo GCash Checkout
// -----------------------------------------------------------------------------
export function subscribeMyWallet(
  uid: string,
  onData: (wallet: WalletAccount) => void
): () => void {
  const empty: WalletAccount = {
    uid,
    diamondBalance: 0,
    earningsDiamonds: 0,
    totalRecharged: 0,
    totalSpent: 0,
  };
  if (!isFirebaseClientConfigured() || !uid) {
    onData(empty);
    return () => {};
  }

  return onSnapshot(
    doc(db, 'wallets', uid),
    (snap) => {
      if (!snap.exists()) {
        onData(empty);
        return;
      }
      const d = snap.data();
      onData({
        uid,
        diamondBalance: Number(d.diamondBalance ?? 0),
        earningsDiamonds: Number(d.earningsDiamonds ?? 0),
        totalRecharged: Number(d.totalRecharged ?? 0),
        totalSpent: Number(d.totalSpent ?? 0),
        lastTxId: typeof d.lastTxId === 'string' ? d.lastTxId : undefined,
        updatedAtIso: typeof d.updatedAtIso === 'string' ? d.updatedAtIso : undefined,
      });
    },
    () => onData(empty)
  );
}

export function subscribeWalletTransactions(
  uid: string,
  onData: (txs: WalletTransaction[]) => void
): () => void {
  if (!isFirebaseClientConfigured() || !uid) {
    onData([]);
    return () => {};
  }
  const q = query(
    collection(db, 'walletTransactions'),
    where('uid', '==', uid),
    limit(60)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: String(data.id || d.id),
            uid: String(data.uid || uid),
            type: (data.type || 'recharge') as WalletTransaction['type'],
            amountDiamonds: Number(data.amountDiamonds ?? 0),
            amountPhp:
              typeof data.amountPhp === 'number' ? data.amountPhp : undefined,
            title: String(data.title || 'Wallet Transaction'),
            referenceId: String(data.referenceId || ''),
            createdAtIso: String(data.createdAtIso || ''),
          };
        })
        .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
      onData(list);
    },
    () => onData([])
  );
}

export function subscribeRechargeOrders(
  uid: string | null,
  isAdmin: boolean,
  onData: (orders: RechargeOrder[]) => void
): () => void {
  if (!isFirebaseClientConfigured() || (!uid && !isAdmin)) {
    onData([]);
    return () => {};
  }
  const q = isAdmin
    ? query(collection(db, 'rechargeOrders'), limit(100))
    : query(collection(db, 'rechargeOrders'), where('uid', '==', uid), limit(50));

  return onSnapshot(
    q,
    (snap) => {
      const list: RechargeOrder[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: String(data.id || d.id),
            uid: String(data.uid || ''),
            username: typeof data.username === 'string' ? data.username : undefined,
            displayName: typeof data.displayName === 'string' ? data.displayName : undefined,
            packageId: String(data.packageId || ''),
            diamonds: Number(data.diamonds ?? 0),
            amountPhp: Number(data.amountPhp ?? 0),
            amountCentavos: Number(data.amountCentavos ?? 0),
            paymongoSessionId: String(data.paymongoSessionId || ''),
            paymongoPaymentId: String(data.paymongoPaymentId || ''),
            paymentMethod: String(data.paymentMethod || 'gcash'),
            status: (data.status === 'paid' || data.status === 'failed'
              ? data.status
              : 'pending') as 'pending' | 'paid' | 'failed',
            createdAtIso: String(data.createdAtIso || ''),
            paidAtIso: typeof data.paidAtIso === 'string' ? data.paidAtIso : undefined,
            updatedAtIso: String(data.updatedAtIso || ''),
          };
        })
        .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
      onData(list);
    },
    () => onData([])
  );
}

export async function fetchDiamondPackagesFromServer(): Promise<DiamondPackage[]> {
  try {
    const res = await fetch('/api/paymongo/packages', { cache: 'no-store' });
    if (!res.ok) return DEFAULT_DIAMOND_PACKAGES;
    const json = (await res.json()) as { packages?: DiamondPackage[] };
    return Array.isArray(json.packages) && json.packages.length > 0
      ? json.packages
      : DEFAULT_DIAMOND_PACKAGES;
  } catch {
    return DEFAULT_DIAMOND_PACKAGES;
  }
}

export async function startPaymongoRechargeCheckout(packageId: string): Promise<{
  orderId: string;
  sessionId: string;
  checkoutUrl: string;
}> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in to recharge diamonds.');
  const token = await user.getIdToken();
  const res = await fetch('/api/paymongo/checkout', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      packageId,
      originUrl: window.location.origin,
    }),
  });
  const body = (await res.json().catch(() => ({}))) as {
    orderId?: string;
    sessionId?: string;
    checkoutUrl?: string;
    error?: string;
    missingEnv?: string[];
  };
  if (!res.ok || !body.checkoutUrl || !body.sessionId || !body.orderId) {
    const missing =
      Array.isArray(body.missingEnv) && body.missingEnv.length > 0
        ? ` (Missing env: ${body.missingEnv.join(', ')})`
        : '';
    throw new Error((body.error || 'Unable to start PayMongo GCash checkout.') + missing);
  }
  return {
    orderId: body.orderId,
    sessionId: body.sessionId,
    checkoutUrl: body.checkoutUrl,
  };
}

export async function verifyPaymongoSessionReturn(
  sessionId: string,
  orderId?: string
): Promise<{
  paid: boolean;
  credited?: boolean;
  alreadyCredited?: boolean;
  diamonds?: number;
  message?: string;
}> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in required.');
  const token = await user.getIdToken();
  const res = await fetch('/api/paymongo/verify', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ sessionId, orderId }),
  });
  const body = (await res.json().catch(() => ({}))) as {
    paid?: boolean;
    credited?: boolean;
    alreadyCredited?: boolean;
    diamonds?: number;
    message?: string;
    error?: string;
  };
  if (!res.ok) {
    throw new Error(body.error || 'Unable to verify PayMongo payment status.');
  }
  return {
    paid: Boolean(body.paid),
    credited: body.credited,
    alreadyCredited: body.alreadyCredited,
    diamonds: body.diamonds,
    message: body.message,
  };
}

// -----------------------------------------------------------------------------
// Virtual Gifts, PK Battles & Real-Time Gift Transactions
// -----------------------------------------------------------------------------
export function subscribeRecentGiftTransactions(
  onData: (gifts: GiftTransaction[]) => void
): () => void {
  if (!isFirebaseClientConfigured()) {
    onData([]);
    return () => {};
  }
  const q = query(
    collection(db, 'giftTransactions'),
    orderBy('createdAtIso', 'desc'),
    limit(300)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: String(data.id || d.id),
            senderUid: String(data.senderUid || ''),
            senderName: String(data.senderName || 'Sender'),
            receiverUid: String(data.receiverUid || ''),
            receiverName: String(data.receiverName || 'Creator'),
            roomId: String(data.roomId || ''),
            giftId: String(data.giftId || ''),
            giftName: String(data.giftName || 'Gift'),
            giftIcon: String(data.giftIcon || '🎁'),
            diamondCost: Number(data.diamondCost ?? 0),
            creatorShare: Number(data.creatorShare ?? 0),
            createdAtIso: String(data.createdAtIso || ''),
          };
        })
        .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
      onData(list);
    },
    () => onData([])
  );
}

export async function sendVirtualGift(params: {
  sender: UserAccount;
  receiverUid: string;
  receiverName: string;
  gift: VirtualGiftItem;
  roomId?: string;
  pkBattleId?: string;
}): Promise<GiftTransaction> {
  if (params.sender.uid === params.receiverUid) {
    throw new Error('You cannot send a gift to yourself.');
  }

  const txId = `gift_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const nowIso = new Date().toISOString();
  const giftDiamonds = Math.max(1, Math.round(Number(params.gift.diamonds)));
  const giftCreatorShare = Math.max(
    1,
    Math.min(giftDiamonds, Math.round(Number(params.gift.creatorShare)))
  );

  const executeGiftTx = async (receiverMode: 'update' | 'create') => {
    await runTransaction(db, async (tx) => {
      const senderWalletRef = doc(db, 'wallets', params.sender.uid);
      const receiverWalletRef = doc(db, 'wallets', params.receiverUid);
      // Only read sender's own wallet (always permitted by isOwner(uid)); never read receiverWalletRef
      const senderSnap = await tx.get(senderWalletRef);

      const senderData = senderSnap.exists()
        ? senderSnap.data()
        : {
            uid: params.sender.uid,
            diamondBalance: 0,
            earningsDiamonds: 0,
            totalRecharged: 0,
            totalSpent: 0,
          };

      const currentBalance = Math.max(
        0,
        Math.round(Number(senderData.diamondBalance ?? 0))
      );
      if (currentBalance < giftDiamonds) {
        throw new Error(
          `Insufficient diamonds (${currentBalance} available, ${giftDiamonds} needed). Recharge via GCash in Wallet.`
        );
      }

      tx.set(doc(db, 'giftTransactions', txId), {
        id: txId,
        senderUid: params.sender.uid,
        senderName: params.sender.displayName.slice(0, 60),
        receiverUid: params.receiverUid,
        receiverName: params.receiverName.slice(0, 60),
        roomId: params.roomId || '',
        giftId: params.gift.id,
        giftName: params.gift.name,
        giftIcon: params.gift.icon,
        diamondCost: giftDiamonds,
        creatorShare: giftCreatorShare,
        createdAtIso: nowIso,
      });

      tx.set(senderWalletRef, {
        uid: params.sender.uid,
        diamondBalance: currentBalance - giftDiamonds,
        earningsDiamonds: Math.max(
          0,
          Math.round(Number(senderData.earningsDiamonds ?? 0))
        ),
        totalRecharged: Math.max(
          0,
          Math.round(Number(senderData.totalRecharged ?? 0))
        ),
        totalSpent:
          Math.max(0, Math.round(Number(senderData.totalSpent ?? 0))) +
          giftDiamonds,
        lastTxId: txId,
        updatedAtIso: nowIso,
      });

      if (receiverMode === 'update') {
        tx.update(receiverWalletRef, {
          earningsDiamonds: increment(giftCreatorShare),
          lastTxId: txId,
          updatedAtIso: nowIso,
        });
      } else {
        tx.set(receiverWalletRef, {
          uid: params.receiverUid,
          diamondBalance: 0,
          earningsDiamonds: giftCreatorShare,
          totalRecharged: 0,
          totalSpent: 0,
          lastTxId: txId,
          updatedAtIso: nowIso,
        });
      }

      tx.set(doc(db, 'walletTransactions', `wt_out_${txId}`), {
        id: `wt_out_${txId}`,
        uid: params.sender.uid,
        type: 'gift_sent',
        amountDiamonds: -giftDiamonds,
        title: `Sent ${params.gift.icon} ${params.gift.name} to ${params.receiverName}`.slice(
          0,
          160
        ),
        referenceId: txId,
        createdAtIso: nowIso,
      });

      tx.set(doc(db, 'walletTransactions', `wt_in_${txId}`), {
        id: `wt_in_${txId}`,
        uid: params.receiverUid,
        type: 'gift_received',
        amountDiamonds: giftCreatorShare,
        title: `Received ${params.gift.icon} ${params.gift.name} from ${params.sender.displayName} (+${giftCreatorShare} Beans)`.slice(
          0,
          160
        ),
        referenceId: txId,
        createdAtIso: nowIso,
      });
    });
  };

  try {
    await executeGiftTx('update');
  } catch (err) {
    const code =
      err && typeof err === 'object' && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';
    const msg = err instanceof Error ? err.message.toLowerCase() : '';
    if (
      code === 'not-found' ||
      code.endsWith('/not-found') ||
      msg.includes('no document to update')
    ) {
      await executeGiftTx('create');
    } else {
      throw err;
    }
  }

  // Update room score, chat toast, PK score & recipient alert cleanly outside wallet lock
  if (params.roomId) {
    updateDoc(doc(db, 'liveRooms', params.roomId), {
      diamondScore: increment(giftDiamonds),
      updatedAt: serverTimestamp(),
    }).catch(() => {});

    addDoc(collection(db, 'liveRooms', params.roomId, 'messages'), {
      roomId: params.roomId,
      senderUid: params.sender.uid,
      senderName: params.sender.displayName.slice(0, 60),
      senderRole: params.sender.familyRole,
      text: `sent ${params.gift.icon} ${params.gift.name} (+${giftDiamonds}💎) to ${params.receiverName}!`.slice(
        0,
        400
      ),
      type: 'gift',
      giftId: params.gift.id,
      giftName: params.gift.name,
      giftIcon: params.gift.icon,
      giftDiamonds: giftDiamonds,
      giftTxId: txId,
      receiverName: params.receiverName.slice(0, 60),
      createdAt: serverTimestamp(),
    }).catch(() => {});
  }

  if (params.pkBattleId) {
    const pkSnap = await getDoc(doc(db, 'pkBattles', params.pkBattleId)).catch(() => null);
    if (pkSnap?.exists()) {
      const pk = pkSnap.data();
      if (pk.status === 'active') {
        if (pk.challengerUid === params.receiverUid) {
          updateDoc(pkSnap.ref, {
            challengerScore: increment(params.gift.diamonds),
          }).catch(() => {});
        } else if (pk.opponentUid === params.receiverUid) {
          updateDoc(pkSnap.ref, {
            opponentScore: increment(params.gift.diamonds),
          }).catch(() => {});
        }
      }
    }
  }

  addDoc(collection(db, 'notifications'), {
    recipientUid: params.receiverUid,
    senderUid: params.sender.uid,
    type: 'gift',
    title: `Received ${params.gift.icon} ${params.gift.name}!`,
    body: `${params.sender.displayName} sent you ${params.gift.name} (+${params.gift.creatorShare} Beans earned).`,
    linkSection: 'wallet',
    linkTargetId: txId,
    read: false,
    createdAt: serverTimestamp(),
  }).catch(() => {});

  return {
    id: txId,
    senderUid: params.sender.uid,
    senderName: params.sender.displayName,
    receiverUid: params.receiverUid,
    receiverName: params.receiverName,
    roomId: params.roomId || '',
    giftId: params.gift.id,
    giftName: params.gift.name,
    giftIcon: params.gift.icon,
    diamondCost: params.gift.diamonds,
    creatorShare: params.gift.creatorShare,
    createdAtIso: nowIso,
  };
}

// -----------------------------------------------------------------------------
// Creator Withdrawal Requests & Admin Wallet Adjustments
// -----------------------------------------------------------------------------
export function subscribeWithdrawalRequests(
  uid: string | null,
  isAdmin: boolean,
  onData: (items: WithdrawalRequest[]) => void
): () => void {
  if (!isFirebaseClientConfigured() || (!uid && !isAdmin)) {
    onData([]);
    return () => {};
  }
  const q = isAdmin
    ? query(collection(db, 'withdrawalRequests'), limit(100))
    : query(collection(db, 'withdrawalRequests'), where('uid', '==', uid), limit(50));

  return onSnapshot(
    q,
    (snap) => {
      const list: WithdrawalRequest[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: String(data.id || d.id),
            uid: String(data.uid || ''),
            username: String(data.username || ''),
            displayName: String(data.displayName || ''),
            diamonds: Number(data.diamonds ?? 0),
            phpEstimate: Number(data.phpEstimate ?? 0),
            gcashNumber: String(data.gcashNumber || ''),
            accountName: String(data.accountName || ''),
            status: (data.status || 'pending') as WithdrawalRequest['status'],
            adminNote: String(data.adminNote || ''),
            createdAtIso: String(data.createdAtIso || ''),
            updatedAtIso: String(data.updatedAtIso || ''),
          };
        })
        .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
      onData(list);
    },
    () => onData([])
  );
}

export async function requestCreatorWithdrawal(params: {
  account: UserAccount;
  diamonds: number;
  gcashNumber: string;
  accountName: string;
  availableEarnings: number;
}): Promise<void> {
  const diamonds = Math.round(params.diamonds);
  if (diamonds < 500) {
    throw new Error('Minimum creator withdrawal is 500 earned Beans.');
  }
  if (diamonds > params.availableEarnings) {
    throw new Error('Withdrawal amount exceeds your available creator earnings.');
  }
  const gcash = params.gcashNumber.trim();
  if (!/^09\d{9}$/.test(gcash) && !/^\+?639\d{9}$/.test(gcash)) {
    throw new Error('Enter a valid Philippine GCash mobile number (e.g., 09171234567).');
  }
  const reqId = `wd_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const nowIso = new Date().toISOString();
  await setDoc(doc(db, 'withdrawalRequests', reqId), {
    id: reqId,
    uid: params.account.uid,
    username: params.account.username,
    displayName: params.account.displayName,
    diamonds,
    phpEstimate: Math.round(diamonds * 0.45),
    gcashNumber: gcash,
    accountName: params.accountName.trim().slice(0, 80),
    status: 'pending',
    adminNote: '',
    createdAtIso: nowIso,
    updatedAtIso: nowIso,
  });
}

export async function adminProcessWithdrawalRequest(
  reqId: string,
  status: 'approved' | 'paid' | 'rejected',
  adminNote: string,
  targetUid?: string,
  deductDiamonds?: number
): Promise<void> {
  const nowIso = new Date().toISOString();
  await updateDoc(doc(db, 'withdrawalRequests', reqId), {
    status,
    adminNote: adminNote.trim().slice(0, 240),
    updatedAtIso: nowIso,
  });
  if (status === 'paid' && targetUid && deductDiamonds && deductDiamonds > 0) {
    const wRef = doc(db, 'wallets', targetUid);
    const snap = await getDoc(wRef);
    if (snap.exists()) {
      const currentEarn = Number(snap.data().earningsDiamonds ?? 0);
      await updateDoc(wRef, {
        earningsDiamonds: Math.max(0, currentEarn - deductDiamonds),
        updatedAtIso: nowIso,
      });
    }
    const txId = `tx_wd_${reqId}`;
    await setDoc(doc(db, 'walletTransactions', txId), {
      id: txId,
      uid: targetUid,
      type: 'withdrawal',
      amountDiamonds: -deductDiamonds,
      title: 'Creator Earnings Cashout Paid (GCash)',
      referenceId: reqId,
      createdAtIso: nowIso,
    });
  }
}

export async function adminAdjustUserWallet(params: {
  targetUid: string;
  deltaDiamonds: number;
  reason: string;
}): Promise<void> {
  const wRef = doc(db, 'wallets', params.targetUid);
  const nowIso = new Date().toISOString();
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(wRef);
    const data = snap.exists()
      ? snap.data()
      : {
          uid: params.targetUid,
          diamondBalance: 0,
          earningsDiamonds: 0,
          totalRecharged: 0,
          totalSpent: 0,
        };
    const nextBalance = Math.max(0, Number(data.diamondBalance ?? 0) + Math.round(params.deltaDiamonds));
    tx.set(wRef, {
      uid: params.targetUid,
      diamondBalance: nextBalance,
      earningsDiamonds: Number(data.earningsDiamonds ?? 0),
      totalRecharged: Number(data.totalRecharged ?? 0),
      totalSpent: Number(data.totalSpent ?? 0),
      updatedAtIso: nowIso,
    });
    const txId = `tx_adj_${Date.now().toString(36)}`;
    tx.set(doc(db, 'walletTransactions', txId), {
      id: txId,
      uid: params.targetUid,
      type: 'admin_adjust',
      amountDiamonds: Math.round(params.deltaDiamonds),
      title: params.reason.trim().slice(0, 120) || 'Admin Balance Adjustment',
      referenceId: 'admin',
      createdAtIso: nowIso,
    });
  });
}

// -----------------------------------------------------------------------------
// PK Battles
// -----------------------------------------------------------------------------
export function subscribePkBattles(
  onData: (battles: PkBattle[]) => void
): () => void {
  if (!isFirebaseClientConfigured()) {
    onData([]);
    return () => {};
  }
  const q = query(collection(db, 'pkBattles'), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: String(data.id || d.id),
            challengerRoomId: String(data.challengerRoomId || ''),
            challengerUid: String(data.challengerUid || ''),
            challengerName: String(data.challengerName || ''),
            challengerAvatar: String(data.challengerAvatar || ''),
            challengerScore: Number(data.challengerScore ?? 0),
            opponentRoomId: String(data.opponentRoomId || ''),
            opponentUid: String(data.opponentUid || ''),
            opponentName: String(data.opponentName || ''),
            opponentAvatar: String(data.opponentAvatar || ''),
            opponentScore: Number(data.opponentScore ?? 0),
            status: (data.status || 'pending') as PkBattle['status'],
            durationSec: Number(data.durationSec ?? 180),
            startedAtMs: Number(data.startedAtMs ?? 0),
            endsAtMs: Number(data.endsAtMs ?? 0),
            winnerUid: String(data.winnerUid || ''),
            createdAtIso: String(data.createdAtIso || ''),
          };
        })
        .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
      onData(list);
    },
    () => onData([])
  );
}

export async function createPkBattleInvite(params: {
  challengerRoomId: string;
  challenger: UserAccount;
  opponentRoomId: string;
  opponentUid: string;
  opponentName: string;
  opponentAvatar: string;
  durationSec?: number;
}): Promise<string> {
  const battleId = `pk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const nowIso = new Date().toISOString();
  await setDoc(doc(db, 'pkBattles', battleId), {
    id: battleId,
    challengerRoomId: params.challengerRoomId,
    challengerUid: params.challenger.uid,
    challengerName: params.challenger.displayName.slice(0, 60),
    challengerAvatar: (params.challenger.profilePicture || '').slice(0, 65536),
    challengerScore: 0,
    opponentRoomId: params.opponentRoomId,
    opponentUid: params.opponentUid,
    opponentName: params.opponentName.slice(0, 60),
    opponentAvatar: (params.opponentAvatar || '').slice(0, 65536),
    opponentScore: 0,
    status: 'pending',
    durationSec: params.durationSec ?? 180,
    startedAtMs: 0,
    endsAtMs: 0,
    winnerUid: '',
    createdAtIso: nowIso,
  });

  await addDoc(collection(db, 'notifications'), {
    recipientUid: params.opponentUid,
    senderUid: params.challenger.uid,
    type: 'pk_battle',
    title: 'PK Battle Challenge!',
    body: `${params.challenger.displayName} invited your live room to a 3-minute PK Battle.`,
    linkSection: 'live',
    linkTargetId: params.opponentRoomId,
    read: false,
    createdAt: serverTimestamp(),
  }).catch(() => {});

  return battleId;
}

export async function respondToPkBattle(
  battle: PkBattle,
  accept: boolean
): Promise<void> {
  const nowMs = Date.now();
  if (!accept) {
    await updateDoc(doc(db, 'pkBattles', battle.id), {
      status: 'declined',
    });
    return;
  }

  await updateDoc(doc(db, 'pkBattles', battle.id), {
    status: 'active',
    startedAtMs: nowMs,
    endsAtMs: nowMs + battle.durationSec * 1000,
  });

  if (battle.challengerRoomId) {
    await updateDoc(doc(db, 'liveRooms', battle.challengerRoomId), {
      pkBattleId: battle.id,
      updatedAt: serverTimestamp(),
    }).catch(() => {});
  }
  if (battle.opponentRoomId) {
    await updateDoc(doc(db, 'liveRooms', battle.opponentRoomId), {
      pkBattleId: battle.id,
      updatedAt: serverTimestamp(),
    }).catch(() => {});
  }
}

export async function endPkBattle(battle: PkBattle): Promise<void> {
  const winnerUid =
    battle.challengerScore > battle.opponentScore
      ? battle.challengerUid
      : battle.opponentScore > battle.challengerScore
      ? battle.opponentUid
      : 'draw';

  await updateDoc(doc(db, 'pkBattles', battle.id), {
    status: 'ended',
    winnerUid,
  });
}

// -----------------------------------------------------------------------------
// Missions & Events
// -----------------------------------------------------------------------------
export function subscribeMyMissions(
  uid: string,
  onData: (progress: UserMissionProgress[]) => void
): () => void {
  if (!isFirebaseClientConfigured() || !uid) {
    onData([]);
    return () => {};
  }
  const q = query(collection(db, 'userMissions'), where('uid', '==', uid), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              uid: String(data.uid || uid),
              missionId: String(data.missionId || ''),
              progress: Number(data.progress ?? 0),
              claimed: Boolean(data.claimed),
              claimedAtIso: typeof data.claimedAtIso === 'string' ? data.claimedAtIso : undefined,
            };
          })
          .sort((a, b) => (b.claimedAtIso || '').localeCompare(a.claimedAtIso || ''))
      );
    },
    () => onData([])
  );
}

export async function claimMissionReward(
  uid: string,
  mission: MissionItem
): Promise<void> {
  const entryId = buildMissionEntryId(uid, mission);
  const nowIso = new Date().toISOString();
  const rewardDiamonds = Math.max(1, Math.min(100, Math.round(mission.rewardDiamonds)));
  const rewardXp = Math.max(0, Math.min(500, Math.round(mission.rewardXp)));

  await runTransaction(db, async (tx) => {
    const mRef = doc(db, 'userMissions', entryId);
    const wRef = doc(db, 'wallets', uid);
    const mSnap = await tx.get(mRef);
    const wSnap = await tx.get(wRef);

    if (mSnap.exists() && mSnap.data().claimed === true) {
      throw new Error('You have already claimed this mission reward for this period.');
    }

    const wData = wSnap.exists()
      ? wSnap.data()
      : {
          uid,
          diamondBalance: 0,
          earningsDiamonds: 0,
          totalRecharged: 0,
          totalSpent: 0,
        };

    tx.set(mRef, {
      id: entryId,
      uid,
      missionId: mission.id,
      progress: mission.targetCount,
      rewardXp,
      claimed: true,
      claimedAtIso: nowIso,
    });

    tx.set(wRef, {
      uid,
      diamondBalance: Number(wData.diamondBalance ?? 0) + rewardDiamonds,
      earningsDiamonds: Number(wData.earningsDiamonds ?? 0),
      totalRecharged: Number(wData.totalRecharged ?? 0),
      totalSpent: Number(wData.totalSpent ?? 0),
      lastTxId: entryId,
      updatedAtIso: nowIso,
    });

    const txId = `tx_mis_${entryId}`;
    tx.set(doc(db, 'walletTransactions', txId), {
      id: txId,
      uid,
      type: 'mission_reward',
      amountDiamonds: rewardDiamonds,
      title: `Mission Reward: ${mission.title}`,
      referenceId: mission.id,
      createdAtIso: nowIso,
    });
  });

  // Best-effort atomic XP + Level sync on user & member directory (guarded against older deployed rules)
  if (rewardXp > 0) {
    try {
      await runTransaction(db, async (tx) => {
        const uRef = doc(db, 'users', uid);
        const dirRef = doc(db, 'memberDirectory', uid);
        const [uSnap, dirSnap] = await Promise.all([tx.get(uRef), tx.get(dirRef)]);
        if (!uSnap.exists() || !dirSnap.exists()) return;
        const currXp = Math.max(0, Math.round(Number(uSnap.data().xp ?? 0)));
        const nextXp = currXp + rewardXp;
        const nextLevel = Math.max(
          Math.max(1, Math.round(Number(uSnap.data().userLevel ?? 1))),
          computeLevelFromXp(nextXp)
        );
        tx.update(uRef, {
          xp: nextXp,
          userLevel: nextLevel,
          updatedAt: serverTimestamp(),
          lastActive: serverTimestamp(),
        });
        tx.update(dirRef, {
          xp: nextXp,
          userLevel: nextLevel,
          updatedAt: serverTimestamp(),
          lastActive: serverTimestamp(),
        });
      });
    } catch {
      // Ignore if Firestore rules update hasn't been deployed yet; diamond & mission claim succeeded
    }
  }
}

export function subscribeEvents(onData: (events: HirayaEvent[]) => void): () => void {
  if (!isFirebaseClientConfigured()) {
    onData(DEFAULT_EVENTS);
    return () => {};
  }
  const q = query(collection(db, 'events'), limit(20));
  return onSnapshot(
    q,
    (snap) => {
      if (snap.empty) {
        onData(DEFAULT_EVENTS);
        return;
      }
      onData(
        snap.docs.map((d) => {
          const data = d.data();
          const rawBannerUrls = Array.isArray(data.bannerUrls)
            ? data.bannerUrls
                .filter((u): u is string => typeof u === 'string' && u.trim().length > 0)
                .map((u) => u.trim())
            : [];
          const singleBanner =
            typeof data.bannerUrl === 'string' && data.bannerUrl.trim()
              ? data.bannerUrl.trim()
              : rawBannerUrls[0] || '';
          const bannerUrls =
            rawBannerUrls.length > 0
              ? rawBannerUrls
              : singleBanner
                ? [singleBanner]
                : [];
          return {
            id: d.id,
            title: String(data.title || 'HIRAYA Event'),
            subtitle: String(data.subtitle || ''),
            badge: String(data.badge || 'Event'),
            endsAtLabel: String(data.endsAtLabel || 'Limited Time'),
            rewardHighlight: String(data.rewardHighlight || ''),
            active: data.active !== false,
            bannerUrl: singleBanner || undefined,
            bannerUrls: bannerUrls.length > 0 ? bannerUrls : undefined,
          };
        })
      );
    },
    () => onData(DEFAULT_EVENTS)
  );
}

export async function adminSaveEvent(event: HirayaEvent): Promise<void> {
  const id = event.id || `evt_${Date.now().toString(36)}`;
  const cleanedUrls = Array.from(
    new Set(
      [...(event.bannerUrls ?? []), ...(event.bannerUrl ? [event.bannerUrl] : [])]
        .map((u) => u.trim())
        .filter(Boolean)
    )
  ).slice(0, 8);
  await setDoc(doc(db, 'events', id), {
    id,
    title: event.title,
    subtitle: event.subtitle,
    badge: event.badge,
    endsAtLabel: event.endsAtLabel,
    rewardHighlight: event.rewardHighlight,
    active: event.active,
    bannerUrl: cleanedUrls[0] ?? '',
    bannerUrls: cleanedUrls,
  });
}

export async function adminDeleteEvent(eventId: string): Promise<void> {
  await deleteDoc(doc(db, 'events', eventId));
}

// -----------------------------------------------------------------------------
// Gemini AI Content Moderation, Warnings, Appeals, Platform Settings & Audit Logs
// -----------------------------------------------------------------------------
export interface GeminiModerationResponse {
  configured: boolean;
  decision: 'allow' | 'review' | 'block';
  blocked: boolean;
  confidence: number;
  reason: string;
}

export async function analyzeContentWithGemini(params: {
  text?: string;
  imageBase64?: string;
  imageMimeType?: string;
  contextType: 'media_post' | 'group_message' | 'live_cover' | 'profile';
}): Promise<GeminiModerationResponse> {
  const user = auth.currentUser;
  if (!user) {
    return {
      configured: false,
      decision: 'allow',
      blocked: false,
      confidence: 0,
      reason: 'Not signed in.',
    };
  }
  const token = await user.getIdToken();
  const res = await fetch('/api/moderation/analyze', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(params),
  });
  if (res.status === 503) {
    return {
      configured: false,
      decision: 'allow',
      blocked: false,
      confidence: 0,
      reason: 'GEMINI_API_KEY not configured on server.',
    };
  }
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'AI moderation check failed.');
  }
  return (await res.json()) as GeminiModerationResponse;
}

export async function queueModerationItem(item: Omit<ModerationQueueItem, 'id' | 'createdAtIso'>): Promise<void> {
  const id = `mod_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  await setDoc(doc(db, 'moderationQueue', id), {
    ...item,
    id,
    createdAtIso: new Date().toISOString(),
  });
}

export function subscribeModerationQueue(
  onData: (items: ModerationQueueItem[]) => void
): () => void {
  if (!isFirebaseClientConfigured()) {
    onData([]);
    return () => {};
  }
  return onSnapshot(
    query(collection(db, 'moderationQueue'), limit(100)),
    (snap) => {
      onData(
        snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: String(data.id || d.id),
              targetUid: String(data.targetUid || ''),
              targetUsername: String(data.targetUsername || ''),
              contentType: (data.contentType || 'media_post') as ModerationQueueItem['contentType'],
              contentId: String(data.contentId || ''),
              excerpt: String(data.excerpt || ''),
              mediaUrl: String(data.mediaUrl || ''),
              aiDecision: (data.aiDecision || 'review') as ModerationQueueItem['aiDecision'],
              aiReason: String(data.aiReason || ''),
              aiConfidence: Number(data.aiConfidence ?? 0.5),
              status: (data.status || 'pending_review') as ModerationQueueItem['status'],
              reviewedByUid: String(data.reviewedByUid || ''),
              createdAtIso: String(data.createdAtIso || ''),
            };
          })
          .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso))
      );
    },
    () => onData([])
  );
}

export async function adminResolveModerationItem(
  itemId: string,
  status: 'approved' | 'removed' | 'dismissed',
  adminUid: string
): Promise<void> {
  await updateDoc(doc(db, 'moderationQueue', itemId), {
    status,
    reviewedByUid: adminUid,
  });
}

export function subscribeUserWarnings(
  uid: string | null,
  isAdmin: boolean,
  onData: (warnings: UserWarning[]) => void
): () => void {
  if (!isFirebaseClientConfigured() || (!uid && !isAdmin)) {
    onData([]);
    return () => {};
  }
  const q = isAdmin
    ? query(collection(db, 'userWarnings'), limit(100))
    : query(collection(db, 'userWarnings'), where('targetUid', '==', uid), limit(30));

  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              targetUid: String(data.targetUid || ''),
              targetUsername: String(data.targetUsername || ''),
              issuedByUid: String(data.issuedByUid || ''),
              reason: String(data.reason || ''),
              severity: (data.severity || 'notice') as UserWarning['severity'],
              createdAtIso: String(data.createdAtIso || ''),
            };
          })
          .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso))
      );
    },
    () => onData([])
  );
}

export async function adminIssueWarning(params: {
  targetUid: string;
  targetUsername: string;
  actorUid: string;
  reason: string;
  severity: UserWarning['severity'];
}): Promise<void> {
  const id = `warn_${Date.now().toString(36)}`;
  await setDoc(doc(db, 'userWarnings', id), {
    id,
    targetUid: params.targetUid,
    targetUsername: params.targetUsername,
    issuedByUid: params.actorUid,
    reason: params.reason.trim().slice(0, 400),
    severity: params.severity,
    createdAtIso: new Date().toISOString(),
  });
}

export function subscribeReportAppeals(
  uid: string | null,
  isAdmin: boolean,
  onData: (appeals: ReportAppeal[]) => void
): () => void {
  if (!isFirebaseClientConfigured() || (!uid && !isAdmin)) {
    onData([]);
    return () => {};
  }
  const q = isAdmin
    ? query(collection(db, 'reportAppeals'), limit(100))
    : query(collection(db, 'reportAppeals'), where('uid', '==', uid), limit(30));

  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              uid: String(data.uid || ''),
              username: String(data.username || ''),
              subject: String(data.subject || ''),
              message: String(data.message || ''),
              status: (data.status || 'open') as ReportAppeal['status'],
              adminResponse: String(data.adminResponse || ''),
              createdAtIso: String(data.createdAtIso || ''),
              updatedAtIso: String(data.updatedAtIso || ''),
            };
          })
          .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso))
      );
    },
    () => onData([])
  );
}

export async function submitReportAppeal(params: {
  uid: string;
  username: string;
  subject: string;
  message: string;
}): Promise<void> {
  const id = `app_${Date.now().toString(36)}`;
  const nowIso = new Date().toISOString();
  await setDoc(doc(db, 'reportAppeals', id), {
    id,
    uid: params.uid,
    username: params.username,
    subject: params.subject.trim().slice(0, 120),
    message: params.message.trim().slice(0, 1000),
    status: 'open',
    adminResponse: '',
    createdAtIso: nowIso,
    updatedAtIso: nowIso,
  });
}

export async function adminResolveAppeal(
  appealId: string,
  status: 'approved' | 'rejected',
  adminResponse: string
): Promise<void> {
  await updateDoc(doc(db, 'reportAppeals', appealId), {
    status,
    adminResponse: adminResponse.trim().slice(0, 500),
    updatedAtIso: new Date().toISOString(),
  });
}

export async function logAdminAction(params: {
  actorUid: string;
  actorName: string;
  action: string;
  targetId: string;
  details: string;
}): Promise<void> {
  const id = `log_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
  await setDoc(doc(db, 'adminAuditLogs', id), {
    id,
    actorUid: params.actorUid,
    actorName: params.actorName,
    action: params.action,
    targetId: params.targetId,
    details: params.details.slice(0, 300),
    createdAtIso: new Date().toISOString(),
  }).catch(() => {});
}

export function subscribeAuditLogs(onData: (logs: AdminAuditLog[]) => void): () => void {
  if (!isFirebaseClientConfigured()) {
    onData([]);
    return () => {};
  }
  return onSnapshot(
    query(collection(db, 'adminAuditLogs'), orderBy('createdAtIso', 'desc'), limit(80)),
    (snap) => {
      onData(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            actorUid: String(data.actorUid || ''),
            actorName: String(data.actorName || ''),
            action: String(data.action || ''),
            targetId: String(data.targetId || ''),
            details: String(data.details || ''),
            createdAtIso: String(data.createdAtIso || ''),
          };
        })
      );
    },
    () => onData([])
  );
}

const DEFAULT_PLATFORM_SETTINGS: PlatformSettings = {
  id: 'global',
  maintenanceMode: false,
  allowNewRegistrations: true,
  strictMediaModeration: true,
  broadcastBannerText: '',
  creatorSharePercent: 70,
  updatedAtIso: '',
};

export function subscribePlatformSettings(
  onData: (settings: PlatformSettings) => void
): () => void {
  if (!isFirebaseClientConfigured()) {
    onData(DEFAULT_PLATFORM_SETTINGS);
    return () => {};
  }
  return onSnapshot(
    doc(db, 'platformSettings', 'global'),
    (snap) => {
      if (!snap.exists()) {
        onData(DEFAULT_PLATFORM_SETTINGS);
        return;
      }
      const d = snap.data();
      onData({
        id: 'global',
        maintenanceMode: Boolean(d.maintenanceMode),
        allowNewRegistrations: d.allowNewRegistrations !== false,
        strictMediaModeration: d.strictMediaModeration !== false,
        broadcastBannerText: String(d.broadcastBannerText || ''),
        creatorSharePercent: Number(d.creatorSharePercent ?? 70),
        updatedAtIso: String(d.updatedAtIso || ''),
      });
    },
    () => onData(DEFAULT_PLATFORM_SETTINGS)
  );
}

export async function adminSavePlatformSettings(
  settings: Omit<PlatformSettings, 'id' | 'updatedAtIso'>
): Promise<void> {
  await setDoc(doc(db, 'platformSettings', 'global'), {
    id: 'global',
    ...settings,
    updatedAtIso: new Date().toISOString(),
  });
}
