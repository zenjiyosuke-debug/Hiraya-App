import crypto from 'node:crypto';
import {
  fetchFirestoreDocument,
  getServiceAccountAccessToken,
  HttpError,
  upsertFirestoreDocumentWithServiceAccount,
  verifyApprovedMemberProfile,
  type VerifiedMemberIdentity,
} from './authAndConfig.ts';

export interface ServerDiamondPackage {
  id: string;
  label: string;
  diamonds: number;
  bonusDiamonds: number;
  amountPhp: number;
  amountCentavos: number;
  badge?: string;
}

export const AUTHORITATIVE_DIAMOND_PACKAGES: ServerDiamondPackage[] = [
  {
    id: 'pkg_70',
    label: 'Starter Pack',
    diamonds: 70,
    bonusDiamonds: 0,
    amountPhp: 50,
    amountCentavos: 5000,
  },
  {
    id: 'pkg_350',
    label: 'Fan Pack',
    diamonds: 350,
    bonusDiamonds: 0,
    amountPhp: 200,
    amountCentavos: 20000,
    badge: 'Popular',
  },
  {
    id: 'pkg_700',
    label: 'Creator Support',
    diamonds: 700,
    bonusDiamonds: 0,
    amountPhp: 350,
    amountCentavos: 35000,
  },
  {
    id: 'pkg_1500',
    label: 'Royal Pack',
    diamonds: 1500,
    bonusDiamonds: 0,
    amountPhp: 700,
    amountCentavos: 70000,
    badge: 'Best Value',
  },
  {
    id: 'pkg_3500',
    label: 'Crown Elite',
    diamonds: 3500,
    bonusDiamonds: 0,
    amountPhp: 1500,
    amountCentavos: 150000,
  },
  {
    id: 'pkg_7000',
    label: 'HIRAYA Majesty',
    diamonds: 7000,
    bonusDiamonds: 0,
    amountPhp: 2500,
    amountCentavos: 250000,
    badge: 'VIP Choice',
  },
];

function getPackageById(packageId: string): ServerDiamondPackage | null {
  return AUTHORITATIVE_DIAMOND_PACKAGES.find((p) => p.id === packageId) ?? null;
}

function getPaymongoAuthHeader(): string {
  const secretKey = (process.env.PAYMONGO_SECRET_KEY || '').trim();
  if (!secretKey) {
    throw new HttpError(
      503,
      'PayMongo GCash payment gateway is not configured on the server.',
      ['PAYMONGO_SECRET_KEY', 'PAYMONGO_WEBHOOK_SECRET']
    );
  }
  return `Basic ${Buffer.from(`${secretKey}:`).toString('base64')}`;
}

export async function createPaymongoCheckoutSession(
  identity: VerifiedMemberIdentity,
  body: { packageId?: unknown; originUrl?: unknown }
) {
  const member = await verifyApprovedMemberProfile(identity);
  const packageId = typeof body.packageId === 'string' ? body.packageId.trim() : '';
  const pkg = getPackageById(packageId);
  if (!pkg) {
    throw new HttpError(400, 'Invalid diamond package selected.');
  }

  const rawOrigin =
    typeof body.originUrl === 'string' && /^https?:\/\//i.test(body.originUrl.trim())
      ? body.originUrl.trim().replace(/\/+$/, '')
      : (process.env.APP_URL || '').trim().replace(/\/+$/, '');

  if (!rawOrigin) {
    throw new HttpError(400, 'Unable to determine application return URL.');
  }

  const orderId = `hry_${Date.now()}_${crypto.randomBytes(5).toString('hex')}`;
  const successUrl = `${rawOrigin}/wallet?paymongo_status=returned&order_id=${encodeURIComponent(
    orderId
  )}`;
  const cancelUrl = `${rawOrigin}/wallet?paymongo_status=cancelled&order_id=${encodeURIComponent(
    orderId
  )}`;

  const authHeader = getPaymongoAuthHeader();
  const payload = {
    data: {
      attributes: {
        billing: {
          name: member.displayName,
          email: identity.email || undefined,
        },
        send_email_receipt: false,
        show_description: true,
        show_line_items: true,
        description: `HIRAYA ${pkg.diamonds.toLocaleString()} Diamonds Recharge (@${member.username})`,
        reference_number: orderId,
        payment_method_types: ['gcash', 'paymaya', 'card'],
        line_items: [
          {
            currency: 'PHP',
            amount: pkg.amountCentavos,
            description: `HIRAYA ${pkg.diamonds.toLocaleString()} Diamonds`,
            name: `${pkg.diamonds.toLocaleString()} HIRAYA Diamonds`,
            quantity: 1,
          },
        ],
        success_url: successUrl,
        cancel_url: cancelUrl,
        metadata: {
          orderId,
          uid: member.uid,
          username: member.username,
          packageId: pkg.id,
          diamonds: String(pkg.diamonds),
          amountPhp: String(pkg.amountPhp),
          amountCentavos: String(pkg.amountCentavos),
        },
      },
    },
  };

  const res = await fetch('https://api.paymongo.com/v1/checkout_sessions', {
    method: 'POST',
    headers: {
      Authorization: authHeader,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const json = (await res.json()) as {
    data?: {
      id?: string;
      attributes?: { checkout_url?: string };
    };
    errors?: Array<{ detail?: string }>;
  };

  if (!res.ok || !json.data?.id || !json.data.attributes?.checkout_url) {
    const detail = json.errors?.[0]?.detail || 'PayMongo checkout session creation failed.';
    throw new HttpError(502, detail);
  }

  const sessionId = json.data.id;
  const nowIso = new Date().toISOString();

  // Persist pending order record via Service Account when configured
  await upsertFirestoreDocumentWithServiceAccount(`rechargeOrders/${orderId}`, {
    id: orderId,
    uid: member.uid,
    username: member.username,
    displayName: member.displayName,
    packageId: pkg.id,
    diamonds: pkg.diamonds,
    amountPhp: pkg.amountPhp,
    amountCentavos: pkg.amountCentavos,
    paymongoSessionId: sessionId,
    paymongoPaymentId: '',
    paymentMethod: 'gcash',
    status: 'pending',
    createdAtIso: nowIso,
    updatedAtIso: nowIso,
  }).catch(() => false);

  return {
    orderId,
    sessionId,
    checkoutUrl: json.data.attributes.checkout_url,
    package: pkg,
  };
}

function parsePaymongoSignatureHeader(headerValue: string): {
  t: string;
  te: string;
  li: string;
} | null {
  if (!headerValue) return null;
  const parts = headerValue.split(',').map((s) => s.trim());
  let t = '';
  let te = '';
  let li = '';
  for (const part of parts) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (key === 't') t = val;
    if (key === 'te') te = val;
    if (key === 'li') li = val;
  }
  if (!t || (!te && !li)) return null;
  return { t, te, li };
}

function safeHexEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
  } catch {
    return false;
  }
}

async function applyVerifiedDiamondCreditWithServiceAccount(params: {
  orderId: string;
  uid: string;
  packageId: string;
  sessionId: string;
  paymentId: string;
  amountCentavos: number;
  currency: string;
  paymentMethod: string;
}): Promise<{ credited: boolean; alreadyCredited: boolean; diamonds: number }> {
  const pkg = getPackageById(params.packageId);
  if (!pkg) {
    throw new HttpError(400, 'Unknown package in payment metadata.');
  }
  if (params.currency.toUpperCase() !== 'PHP') {
    throw new HttpError(400, 'Currency mismatch.');
  }
  if (params.amountCentavos !== pkg.amountCentavos) {
    throw new HttpError(400, 'Payment amount does not match package price.');
  }

  const accessToken = await getServiceAccountAccessToken();
  if (!accessToken) {
    throw new HttpError(
      503,
      'FIREBASE_SERVICE_ACCOUNT_JSON is required for secure server-side wallet crediting.',
      ['FIREBASE_SERVICE_ACCOUNT_JSON']
    );
  }

  const existingOrder = await fetchFirestoreDocument(
    `rechargeOrders/${params.orderId}`,
    accessToken
  );
  if (existingOrder && existingOrder.status === 'paid') {
    return {
      credited: false,
      alreadyCredited: true,
      diamonds: pkg.diamonds,
    };
  }

  const existingWallet = await fetchFirestoreDocument(
    `wallets/${params.uid}`,
    accessToken
  );
  const currentDiamonds = Number(existingWallet?.diamondBalance ?? 0);
  const currentRecharged = Number(existingWallet?.totalRecharged ?? 0);
  const currentEarnings = Number(existingWallet?.earningsDiamonds ?? 0);
  const currentSpent = Number(existingWallet?.totalSpent ?? 0);
  const nowIso = new Date().toISOString();

  await upsertFirestoreDocumentWithServiceAccount(`wallets/${params.uid}`, {
    uid: params.uid,
    diamondBalance: currentDiamonds + pkg.diamonds,
    earningsDiamonds: currentEarnings,
    totalRecharged: currentRecharged + pkg.diamonds,
    totalSpent: currentSpent,
    updatedAtIso: nowIso,
  });

  await upsertFirestoreDocumentWithServiceAccount(`rechargeOrders/${params.orderId}`, {
    id: params.orderId,
    uid: params.uid,
    packageId: pkg.id,
    diamonds: pkg.diamonds,
    amountPhp: pkg.amountPhp,
    amountCentavos: pkg.amountCentavos,
    paymongoSessionId: params.sessionId,
    paymongoPaymentId: params.paymentId,
    paymentMethod: params.paymentMethod || 'gcash',
    status: 'paid',
    paidAtIso: nowIso,
    updatedAtIso: nowIso,
  });

  const txId = `tx_pm_${params.orderId}`;
  await upsertFirestoreDocumentWithServiceAccount(`walletTransactions/${txId}`, {
    id: txId,
    uid: params.uid,
    type: 'recharge',
    amountDiamonds: pkg.diamonds,
    amountPhp: pkg.amountPhp,
    title: `GCash Recharge (+${pkg.diamonds.toLocaleString()} Diamonds)`,
    referenceId: params.paymentId || params.sessionId,
    createdAtIso: nowIso,
  });

  return {
    credited: true,
    alreadyCredited: false,
    diamonds: pkg.diamonds,
  };
}

export async function handlePaymongoWebhook(
  rawBody: Buffer,
  signatureHeader: string | undefined
) {
  const webhookSecret = (process.env.PAYMONGO_WEBHOOK_SECRET || '').trim();
  if (!webhookSecret) {
    throw new HttpError(
      503,
      'PAYMONGO_WEBHOOK_SECRET is not configured.',
      ['PAYMONGO_WEBHOOK_SECRET']
    );
  }

  const parsedSig = parsePaymongoSignatureHeader(signatureHeader || '');
  if (!parsedSig) {
    throw new HttpError(401, 'Missing or malformed Paymongo-Signature header.');
  }

  const rawText = rawBody.toString('utf8');
  const expectedSig = crypto
    .createHmac('sha256', webhookSecret)
    .update(`${parsedSig.t}.${rawText}`)
    .digest('hex');

  const validTest = safeHexEqual(parsedSig.te, expectedSig);
  const validLive = safeHexEqual(parsedSig.li, expectedSig);
  if (!validTest && !validLive) {
    throw new HttpError(401, 'Invalid PayMongo webhook signature.');
  }

  const event = JSON.parse(rawText) as {
    data?: {
      id?: string;
      attributes?: {
        type?: string;
        data?: {
          id?: string;
          type?: string;
          attributes?: {
            amount?: number;
            currency?: string;
            status?: string;
            reference_number?: string;
            metadata?: Record<string, string>;
            payment_method_used?: string;
            payments?: Array<{
              id?: string;
              attributes?: {
                amount?: number;
                currency?: string;
                status?: string;
                source?: { type?: string };
              };
            }>;
          };
        };
      };
    };
  };

  const eventType = event.data?.attributes?.type || '';
  const resource = event.data?.attributes?.data;
  const attrs = resource?.attributes;

  if (!attrs) {
    return { received: true, ignored: true };
  }

  const isPaidEvent =
    eventType === 'checkout_session.payment.paid' ||
    eventType === 'payment.paid';

  if (!isPaidEvent) {
    return { received: true, ignored: true, eventType };
  }

  const metadata = attrs.metadata || {};
  const orderId = metadata.orderId || attrs.reference_number || '';
  const uid = metadata.uid || '';
  const packageId = metadata.packageId || '';

  const firstPayment = Array.isArray(attrs.payments) ? attrs.payments[0] : undefined;
  const paymentId = firstPayment?.id || resource?.id || '';
  const paidAmountCentavos = Number(
    firstPayment?.attributes?.amount ?? attrs.amount ?? 0
  );
  const currency = String(
    firstPayment?.attributes?.currency ?? attrs.currency ?? 'PHP'
  );
  const paymentMethod = String(
    attrs.payment_method_used || firstPayment?.attributes?.source?.type || 'gcash'
  );

  if (!orderId || !uid || !packageId) {
    return { received: true, ignored: true, reason: 'Missing HIRAYA order metadata' };
  }

  const result = await applyVerifiedDiamondCreditWithServiceAccount({
    orderId,
    uid,
    packageId,
    sessionId: resource?.type === 'checkout_session' ? resource.id || '' : '',
    paymentId,
    amountCentavos: paidAmountCentavos,
    currency,
    paymentMethod,
  });

  return {
    received: true,
    eventType,
    orderId,
    ...result,
  };
}

export async function verifyPaymongoCheckoutReturn(
  identity: VerifiedMemberIdentity,
  body: { sessionId?: unknown; orderId?: unknown }
) {
  await verifyApprovedMemberProfile(identity);
  const authHeader = getPaymongoAuthHeader();

  const sessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';
  if (!sessionId) {
    throw new HttpError(400, 'Checkout session ID is required.');
  }

  const res = await fetch(
    `https://api.paymongo.com/v1/checkout_sessions/${encodeURIComponent(sessionId)}`,
    {
      headers: {
        Authorization: authHeader,
        Accept: 'application/json',
      },
    }
  );

  if (!res.ok) {
    throw new HttpError(502, 'Unable to verify checkout session with PayMongo.');
  }

  const json = (await res.json()) as {
    data?: {
      id?: string;
      attributes?: {
        payment_intent?: { attributes?: { status?: string } };
        payments?: Array<{
          id?: string;
          attributes?: {
            amount?: number;
            currency?: string;
            status?: string;
            source?: { type?: string };
          };
        }>;
        metadata?: Record<string, string>;
        reference_number?: string;
      };
    };
  };

  const attrs = json.data?.attributes;
  const firstPaid = attrs?.payments?.find((p) => p.attributes?.status === 'paid');

  if (!firstPaid) {
    return {
      paid: false,
      status: attrs?.payment_intent?.attributes?.status || 'pending',
    };
  }

  const metadata = attrs?.metadata || {};
  const orderId = metadata.orderId || (typeof body.orderId === 'string' ? body.orderId : '') || attrs?.reference_number || '';
  const packageId = metadata.packageId || '';
  const metaUid = metadata.uid || '';

  if (metaUid && metaUid !== identity.uid) {
    throw new HttpError(403, 'Checkout session belongs to another user.');
  }

  const hasServiceAccount = Boolean(await getServiceAccountAccessToken().catch(() => null));
  if (!hasServiceAccount) {
    return {
      paid: true,
      credited: false,
      needsWebhookServiceAccount: true,
      message:
        'Payment succeeded on PayMongo. Server webhook crediting requires FIREBASE_SERVICE_ACCOUNT_JSON configured in production.',
    };
  }

  const result = await applyVerifiedDiamondCreditWithServiceAccount({
    orderId,
    uid: identity.uid,
    packageId,
    sessionId,
    paymentId: firstPaid.id || '',
    amountCentavos: Number(firstPaid.attributes?.amount ?? 0),
    currency: String(firstPaid.attributes?.currency ?? 'PHP'),
    paymentMethod: String(firstPaid.attributes?.source?.type ?? 'gcash'),
  });

  return {
    paid: true,
    ...result,
    orderId,
  };
}
