import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { AccessToken } from 'livekit-server-sdk';
import { isUserKickedInMemory } from './roomState.ts';

const BOOTSTRAPPED_ADMIN_EMAIL = 'markanthonydelmundo20@gmail.com';
const FIREBASE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

const ALLOWED_CLOUDINARY_FOLDERS = new Set([
  'tno/avatars',
  'tno/covers',
  'tno/media',
  'tno/chat',
  'hiraya/avatars',
  'hiraya/covers',
  'hiraya/media',
  'hiraya/chat',
  'hiraya/live-covers',
]);

export interface VerifiedMemberIdentity {
  uid: string;
  email: string;
  emailVerified: boolean;
  provider: 'firebase';
  rawToken: string;
}

export interface FirebaseServerConfig {
  projectId: string;
  firestoreDatabaseId: string;
  apiKey: string;
  databaseURL: string;
}

let cachedAppletConfig: Partial<FirebaseServerConfig> | null = null;

function readAppletConfigFile(): Partial<FirebaseServerConfig> {
  if (cachedAppletConfig) return cachedAppletConfig;
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8')) as Record<
        string,
        unknown
      >;
      cachedAppletConfig = {
        projectId:
          typeof parsed.projectId === 'string' ? parsed.projectId.trim() : '',
        firestoreDatabaseId:
          typeof parsed.firestoreDatabaseId === 'string'
            ? parsed.firestoreDatabaseId.trim()
            : '(default)',
        apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey.trim() : '',
        databaseURL:
          typeof parsed.databaseURL === 'string'
            ? parsed.databaseURL.trim()
            : '',
      };
      return cachedAppletConfig;
    }
  } catch {
    // Ignore read errors
  }
  cachedAppletConfig = {};
  return cachedAppletConfig;
}

export function getFirebaseServerConfig(): FirebaseServerConfig {
  const fileCfg = readAppletConfigFile();
  const hasValidFileConfig = Boolean(
    fileCfg.projectId &&
      fileCfg.projectId !== 'remixed-project-id' &&
      fileCfg.apiKey
  );

  if (hasValidFileConfig) {
    return {
      projectId: fileCfg.projectId || '',
      firestoreDatabaseId: fileCfg.firestoreDatabaseId || '(default)',
      apiKey: fileCfg.apiKey || '',
      databaseURL: fileCfg.databaseURL || '',
    };
  }

  const projectId = (
    process.env.FIREBASE_PROJECT_ID ||
    process.env.VITE_FIREBASE_PROJECT_ID ||
    fileCfg.projectId ||
    ''
  ).trim();
  const firestoreDatabaseId = (
    process.env.FIREBASE_FIRESTORE_DATABASE_ID ||
    process.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID ||
    fileCfg.firestoreDatabaseId ||
    '(default)'
  ).trim();
  const apiKey = (
    process.env.FIREBASE_API_KEY ||
    process.env.VITE_FIREBASE_API_KEY ||
    fileCfg.apiKey ||
    ''
  ).trim();
  const databaseURL = (
    process.env.FIREBASE_DATABASE_URL ||
    process.env.VITE_FIREBASE_DATABASE_URL ||
    fileCfg.databaseURL ||
    ''
  ).trim();

  return { projectId, firestoreDatabaseId, apiKey, databaseURL };
}

let cachedCerts: Record<string, string> = {};
let certsExpiresAt = 0;
let certsInFlightPromise: Promise<Record<string, string>> | null = null;

async function getFirebasePublicCerts(
  forceRefresh = false
): Promise<Record<string, string>> {
  if (!forceRefresh && certsExpiresAt > Date.now() && Object.keys(cachedCerts).length > 0) {
    return cachedCerts;
  }

  if (!forceRefresh && certsInFlightPromise) {
    return certsInFlightPromise;
  }

  const fetchPromise = (async () => {
    const res = await fetch(FIREBASE_CERTS_URL);
    if (!res.ok) {
      throw new HttpError(503, 'Unable to fetch Firebase public verification certificates.');
    }

    const cacheControl = res.headers.get('cache-control') || '';
    const maxAgeMatch = /max-age=(\d+)/i.exec(cacheControl);
    const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
    cachedCerts = (await res.json()) as Record<string, string>;
    certsExpiresAt = Date.now() + Math.max(60, maxAgeSec) * 1000;
    return cachedCerts;
  })().finally(() => {
    if (certsInFlightPromise === fetchPromise) {
      certsInFlightPromise = null;
    }
  });

  certsInFlightPromise = fetchPromise;
  return fetchPromise;
}

// Non-blocking cert pre-warm so the first LiveKit token request avoids TLS/cert fetch latency
void getFirebasePublicCerts(false).catch(() => {});

function decodeBase64UrlJson<T>(segment: string): T | null {
  try {
    const padded = segment.replace(/-/g, '+').replace(/_/g, '/');
    const json = Buffer.from(padded, 'base64').toString('utf8');
    return JSON.parse(json) as T;
  } catch {
    return null;
  }
}

export async function verifyBearerIdentity(
  authHeader: string | undefined
): Promise<VerifiedMemberIdentity> {
  const token =
    authHeader && authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : '';
  if (!token) {
    throw new HttpError(401, 'Authentication required.');
  }

  const { projectId } = getFirebaseServerConfig();
  if (!projectId) {
    throw new HttpError(
      503,
      'Firebase project configuration is missing on the server.',
      ['FIREBASE_PROJECT_ID']
    );
  }

  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new HttpError(401, 'Malformed Firebase ID token.');
  }

  const [headerB64, payloadB64, signatureB64] = parts;
  const header = decodeBase64UrlJson<{ alg?: string; kid?: string }>(headerB64);
  const payload = decodeBase64UrlJson<{
    aud?: string;
    iss?: string;
    sub?: string;
    email?: string;
    email_verified?: boolean;
    exp?: number;
    iat?: number;
    auth_time?: number;
  }>(payloadB64);

  if (!header || !payload || header.alg !== 'RS256' || !header.kid) {
    throw new HttpError(401, 'Invalid Firebase ID token header.');
  }

  let certs = await getFirebasePublicCerts(false);
  let certPem = certs[header.kid];
  if (!certPem) {
    certs = await getFirebasePublicCerts(true);
    certPem = certs[header.kid];
  }
  if (!certPem) {
    throw new HttpError(401, 'Unknown Firebase signing key.');
  }

  const sigBuffer = Buffer.from(
    signatureB64.replace(/-/g, '+').replace(/_/g, '/'),
    'base64'
  );
  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  const isValidSig = verifier.verify(certPem, sigBuffer);

  if (!isValidSig) {
    throw new HttpError(401, 'Invalid Firebase ID token signature.');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const expectedIssuer = `https://securetoken.google.com/${projectId}`;

  if (payload.aud !== projectId || payload.iss !== expectedIssuer) {
    throw new HttpError(401, 'Firebase ID token does not match this project.');
  }
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) {
    throw new HttpError(401, 'Firebase session token has expired.');
  }
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) {
    throw new HttpError(401, 'Invalid Firebase token issue timestamp.');
  }
  if (
    typeof payload.sub !== 'string' ||
    payload.sub.trim().length === 0 ||
    payload.sub.length > 128
  ) {
    throw new HttpError(401, 'Firebase ID token is missing user UID.');
  }

  return {
    uid: payload.sub.trim(),
    email: (payload.email || '').toLowerCase(),
    emailVerified: Boolean(payload.email_verified),
    provider: 'firebase',
    rawToken: token,
  };
}

function firestoreValueToJs(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object') return null;
  const val = raw as Record<string, unknown>;
  if ('stringValue' in val) return String(val.stringValue ?? '');
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('timestampValue' in val) return String(val.timestampValue ?? '');
  if ('nullValue' in val) return null;
  if ('arrayValue' in val) {
    const arr = val.arrayValue as { values?: unknown[] } | undefined;
    return Array.isArray(arr?.values)
      ? arr.values.map(firestoreValueToJs)
      : [];
  }
  if ('mapValue' in val) {
    const mapObj = val.mapValue as
      | { fields?: Record<string, unknown> }
      | undefined;
    const out: Record<string, unknown> = {};
    if (mapObj?.fields) {
      for (const [k, v] of Object.entries(mapObj.fields)) {
        out[k] = firestoreValueToJs(v);
      }
    }
    return out;
  }
  return null;
}

export function jsToFirestoreValue(val: unknown): Record<string, unknown> {
  if (val === null || val === undefined) {
    return { nullValue: null };
  }
  if (typeof val === 'boolean') {
    return { booleanValue: val };
  }
  if (typeof val === 'number') {
    if (Number.isInteger(val)) {
      return { integerValue: String(val) };
    }
    return { doubleValue: val };
  }
  if (typeof val === 'string') {
    return { stringValue: val };
  }
  if (val instanceof Date) {
    return { timestampValue: val.toISOString() };
  }
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map((item) => jsToFirestoreValue(item)) } };
  }
  if (typeof val === 'object') {
    const fields: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) {
        fields[k] = jsToFirestoreValue(v);
      }
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

export function toFirestoreFields(data: Record<string, unknown>): Record<string, unknown> {
  const fields: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(data)) {
    if (v !== undefined) {
      fields[k] = jsToFirestoreValue(v);
    }
  }
  return fields;
}

let cachedServiceAccessToken: { token: string; expiresAt: number } | null = null;

interface ParsedServiceAccount {
  client_email: string;
  private_key: string;
  token_uri?: string;
}

export function getServiceAccountCredentials(): ParsedServiceAccount | null {
  const raw = (process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim();
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<ParsedServiceAccount>;
    if (
      typeof parsed.client_email === 'string' &&
      parsed.client_email.includes('@') &&
      typeof parsed.private_key === 'string' &&
      parsed.private_key.includes('BEGIN PRIVATE KEY')
    ) {
      return {
        client_email: parsed.client_email,
        private_key: parsed.private_key.replace(/\\n/g, '\n'),
        token_uri: parsed.token_uri || 'https://oauth2.googleapis.com/token',
      };
    }
  } catch {
    // Ignore malformed JSON
  }
  return null;
}

export async function getServiceAccountAccessToken(): Promise<string | null> {
  if (cachedServiceAccessToken && cachedServiceAccessToken.expiresAt > Date.now() + 60_000) {
    return cachedServiceAccessToken.token;
  }
  const sa = getServiceAccountCredentials();
  if (!sa) return null;

  const now = Math.floor(Date.now() / 1000);
  const headerB64 = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
  const claimB64 = Buffer.from(
    JSON.stringify({
      iss: sa.client_email,
      scope: 'https://www.googleapis.com/auth/datastore',
      aud: sa.token_uri || 'https://oauth2.googleapis.com/token',
      exp: now + 3600,
      iat: now,
    })
  ).toString('base64url');

  const signer = crypto.createSign('RSA-SHA256');
  signer.update(`${headerB64}.${claimB64}`);
  const sigB64 = signer.sign(sa.private_key, 'base64url');
  const assertion = `${headerB64}.${claimB64}.${sigB64}`;

  const tokenRes = await fetch(sa.token_uri || 'https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }).toString(),
  });

  if (!tokenRes.ok) {
    throw new HttpError(500, 'Failed to obtain Firebase Service Account OAuth token.');
  }

  const tokenData = (await tokenRes.json()) as { access_token?: string; expires_in?: number };
  if (!tokenData.access_token) {
    throw new HttpError(500, 'Google OAuth response missing access_token.');
  }

  cachedServiceAccessToken = {
    token: tokenData.access_token,
    expiresAt: Date.now() + (tokenData.expires_in ?? 3600) * 1000,
  };
  return cachedServiceAccessToken.token;
}

export function getFirestoreDocName(docPath: string): string {
  const { projectId, firestoreDatabaseId } = getFirebaseServerConfig();
  const dbId = firestoreDatabaseId || '(default)';
  const safePath = docPath
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
  return `projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(
    dbId
  )}/documents/${safePath}`;
}

export async function fetchFirestoreDocument(
  docPath: string,
  bearerToken: string
): Promise<Record<string, unknown> | null> {
  const { projectId, firestoreDatabaseId } = getFirebaseServerConfig();
  const dbId = firestoreDatabaseId || '(default)';
  const safePath = docPath
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/${encodeURIComponent(dbId)}/documents/${safePath}`;

  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${bearerToken}`,
    },
  });

  if (res.status === 404) {
    return null;
  }
  if (!res.ok) {
    throw new HttpError(
      res.status === 401 || res.status === 403 ? 403 : 500,
      'Unable to verify Firestore authorization.'
    );
  }

  const doc = (await res.json()) as { fields?: Record<string, unknown> };
  if (!doc.fields) return {};
  const result: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(doc.fields)) {
    result[k] = firestoreValueToJs(v);
  }
  return result;
}

export async function upsertFirestoreDocumentWithServiceAccount(
  docPath: string,
  data: Record<string, unknown>,
  mergeFields?: string[]
): Promise<boolean> {
  const accessToken = await getServiceAccountAccessToken();
  if (!accessToken) return false;

  const docName = getFirestoreDocName(docPath);
  const query = mergeFields && mergeFields.length > 0
    ? `?${mergeFields.map((f) => `updateMask.fieldPaths=${encodeURIComponent(f)}`).join('&')}`
    : '';
  const url = `https://firestore.googleapis.com/v1/${docName}${query}`;

  const res = await fetch(url, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      fields: toFirestoreFields(data),
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new HttpError(500, `Firestore service write failed: ${errText || res.status}`);
  }
  return true;
}

export interface FirestoreRestWriteOp {
  update?: {
    name: string;
    fields: Record<string, unknown>;
  };
  updateMask?: {
    fieldPaths: string[];
  };
  currentDocument?: {
    exists?: boolean;
    updateTime?: string;
  };
  updateTransforms?: Array<{
    fieldPath: string;
    increment?: { integerValue?: string; doubleValue?: number };
    setToServerValue?: 'REQUEST_TIME';
  }>;
  transform?: {
    document: string;
    fieldTransforms: Array<{
      fieldPath: string;
      increment?: { integerValue?: string; doubleValue?: number };
      setToServerValue?: 'REQUEST_TIME';
    }>;
  };
}

export function firestoreDocFieldsToJs(
  fields: Record<string, unknown> | undefined
): Record<string, unknown> {
  if (!fields) return {};
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(fields)) {
    out[k] = firestoreValueToJs(v);
  }
  return out;
}

function getFirestoreDbRootUrl(): string {
  const { projectId, firestoreDatabaseId } = getFirebaseServerConfig();
  if (!projectId) {
    throw new HttpError(
      503,
      'Firebase project configuration is missing on the server.',
      ['FIREBASE_PROJECT_ID']
    );
  }
  const dbId = firestoreDatabaseId || '(default)';
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/${encodeURIComponent(dbId)}`;
}

export async function beginFirestoreTransaction(
  accessToken: string,
  readOnly = false
): Promise<string> {
  const url = `${getFirestoreDbRootUrl()}/documents:beginTransaction`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      options: readOnly ? { readOnly: {} } : { readWrite: {} },
    }),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new HttpError(500, `Unable to start Firestore transaction: ${errText || res.status}`);
  }
  const json = (await res.json()) as { transaction?: string };
  if (!json.transaction) {
    throw new HttpError(500, 'Firestore beginTransaction response missing token.');
  }
  return json.transaction;
}

export async function batchGetFirestoreDocuments(
  docPaths: string[],
  accessToken: string,
  transactionId?: string
): Promise<Map<string, Record<string, unknown> | null>> {
  const result = new Map<string, Record<string, unknown> | null>();
  if (docPaths.length === 0) return result;

  const url = `${getFirestoreDbRootUrl()}/documents:batchGet`;
  const nameToPath = new Map<string, string>();
  const documents: string[] = [];
  for (const p of docPaths) {
    const name = getFirestoreDocName(p);
    nameToPath.set(name, p);
    documents.push(name);
    result.set(p, null);
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      documents,
      ...(transactionId ? { transaction: transactionId } : {}),
    }),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new HttpError(500, `Firestore batchGet failed: ${errText || res.status}`);
  }

  const rows = (await res.json()) as Array<{
    found?: { name?: string; fields?: Record<string, unknown> };
    missing?: string;
  }>;
  if (!Array.isArray(rows)) return result;

  for (const row of rows) {
    if (row.found?.name) {
      const matched = nameToPath.get(row.found.name);
      if (matched) {
        result.set(matched, firestoreDocFieldsToJs(row.found.fields));
      }
    }
  }
  return result;
}

export async function commitFirestoreWrites(
  writes: FirestoreRestWriteOp[],
  accessToken: string,
  transactionId?: string
): Promise<void> {
  const url = `${getFirestoreDbRootUrl()}/documents:commit`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      writes,
      ...(transactionId ? { transaction: transactionId } : {}),
    }),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    if (res.status === 409 || res.status === 412 || errText.includes('ABORTED') || errText.includes('FAILED_PRECONDITION')) {
      throw new HttpError(409, `Concurrent state conflict: ${errText || res.status}`);
    }
    throw new HttpError(500, `Firestore commit failed: ${errText || res.status}`);
  }
}

export async function rollbackFirestoreTransaction(
  transactionId: string,
  accessToken: string
): Promise<void> {
  const url = `${getFirestoreDbRootUrl()}/documents:rollback`;
  await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ transaction: transactionId }),
  }).catch(() => {});
}

export async function runFirestoreAtomicTransaction<T>(
  fn: (ctx: {
    accessToken: string;
    transactionId: string;
    batchGet: (paths: string[]) => Promise<Map<string, Record<string, unknown> | null>>;
    commit: (writes: FirestoreRestWriteOp[]) => Promise<void>;
  }) => Promise<T>
): Promise<T> {
  const accessToken = await getServiceAccountAccessToken();
  if (!accessToken) {
    throw new HttpError(
      503,
      'Firebase service account credentials are required on the server for atomic transactions.',
      ['FIREBASE_SERVICE_ACCOUNT_JSON']
    );
  }

  let lastErr: unknown;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const transactionId = await beginFirestoreTransaction(accessToken, false);
    let committed = false;
    try {
      const value = await fn({
        accessToken,
        transactionId,
        batchGet: (paths) => batchGetFirestoreDocuments(paths, accessToken, transactionId),
        commit: async (writes) => {
          await commitFirestoreWrites(writes, accessToken, transactionId);
          committed = true;
        },
      });
      if (!committed) {
        await rollbackFirestoreTransaction(transactionId, accessToken);
      }
      return value;
    } catch (err) {
      if (!committed) {
        await rollbackFirestoreTransaction(transactionId, accessToken);
      }
      lastErr = err;
      const isConflict = err instanceof HttpError && err.status === 409;
      if (isConflict && attempt < 2) {
        await new Promise((r) => setTimeout(r, 40 * (attempt + 1)));
        continue;
      }
      throw err;
    }
  }
  throw lastErr instanceof Error ? lastErr : new HttpError(500, 'Atomic transaction failed.');
}

export async function getFirestoreAuthToken(fallbackBearerToken?: string): Promise<string | null> {
  const saToken = await getServiceAccountAccessToken().catch(() => null);
  if (saToken) return saToken;
  return fallbackBearerToken ? fallbackBearerToken.trim() : null;
}

export async function runFirestoreCollectionQuery(
  collectionId: string,
  bearerToken: string,
  options?: {
    orderByField?: string;
    direction?: 'ASCENDING' | 'DESCENDING';
    limit?: number;
    whereEqual?: {
      fieldPath: string;
      value: string | boolean | number;
    };
  }
): Promise<Array<{ id: string; data: Record<string, unknown> }>> {
  const { projectId, firestoreDatabaseId } = getFirebaseServerConfig();
  if (!projectId) return [];
  const dbId = firestoreDatabaseId || '(default)';
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/${encodeURIComponent(dbId)}/documents:runQuery`;

  const structuredQuery: Record<string, unknown> = {
    from: [{ collectionId }],
    limit: options?.limit ?? 200,
  };
  if (options?.whereEqual) {
    structuredQuery.where = {
      fieldFilter: {
        field: { fieldPath: options.whereEqual.fieldPath },
        op: 'EQUAL',
        value: jsToFirestoreValue(options.whereEqual.value),
      },
    };
  }
  if (options?.orderByField) {
    structuredQuery.orderBy = [
      {
        field: { fieldPath: options.orderByField },
        direction: options.direction ?? 'DESCENDING',
      },
    ];
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${bearerToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ structuredQuery }),
  });

  if (!res.ok) {
    return [];
  }

  const rows = (await res.json()) as Array<{
    document?: { name?: string; fields?: Record<string, unknown> };
  }>;
  if (!Array.isArray(rows)) return [];

  const out: Array<{ id: string; data: Record<string, unknown> }> = [];
  for (const row of rows) {
    if (!row.document?.fields) continue;
    const nameParts = String(row.document.name || '').split('/');
    const docId = decodeURIComponent(nameParts[nameParts.length - 1] || '');
    const data: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(row.document.fields)) {
      data[k] = firestoreValueToJs(v);
    }
    if (docId) {
      out.push({ id: docId, data });
    }
  }
  return out;
}

export async function checkFirestoreRoomKickRecord(
  roomId: string,
  targetUid: string,
  hostUid: string,
  adminIds: string[],
  bearerToken: string
): Promise<boolean> {
  if (!roomId || !targetUid || targetUid === hostUid) return false;
  const { projectId } = getFirebaseServerConfig();
  if (!projectId) return false;
  const parentName = getFirestoreDocName(`liveRooms/${roomId}`);
  const url = `https://firestore.googleapis.com/v1/${parentName}:runQuery`;

  const structuredQuery = {
    from: [{ collectionId: 'messages' }],
    where: {
      fieldFilter: {
        field: { fieldPath: 'type' },
        op: 'EQUAL',
        value: { stringValue: 'system' },
      },
    },
    limit: 60,
  };

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${bearerToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ structuredQuery }),
    });
    if (!res.ok) return false;
    const rows = (await res.json()) as Array<{
      document?: { fields?: Record<string, unknown> };
    }>;
    if (!Array.isArray(rows)) return false;

    const kickExact = `[[HIRAYA_KICK]]${targetUid}`;
    const kickPrefix = `${kickExact}|`;
    const moderatorUids = new Set<string>([hostUid, ...adminIds]);

    for (const row of rows) {
      const fields = row.document?.fields;
      if (!fields) continue;
      const text = String(firestoreValueToJs(fields.text) || '');
      const senderUid = String(firestoreValueToJs(fields.senderUid) || '');
      if (!moderatorUids.has(senderUid)) continue;
      if (text === kickExact || text.startsWith(kickPrefix)) {
        return true;
      }
    }
  } catch {
    return false;
  }
  return false;
}

export interface AuthorizedMemberProfile {
  uid: string;
  username: string;
  displayName: string;
  bigoId: string;
  familyRole: string;
  isMuted: boolean;
  isAdmin: boolean;
}

const MEMBER_PROFILE_CACHE_TTL_MS = 15_000;
const verifiedMemberCache = new Map<
  string,
  { profile: AuthorizedMemberProfile; expiresAt: number }
>();

export async function verifyApprovedMemberProfile(
  identity: VerifiedMemberIdentity
): Promise<AuthorizedMemberProfile> {
  const cached = verifiedMemberCache.get(identity.uid);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.profile;
  }

  const isBootstrappedAdmin =
    identity.emailVerified && identity.email === BOOTSTRAPPED_ADMIN_EMAIL;

  const userDoc = await fetchFirestoreDocument(
    `users/${identity.uid}`,
    identity.rawToken
  );

  let profile: AuthorizedMemberProfile;
  if (!userDoc) {
    if (isBootstrappedAdmin) {
      profile = {
        uid: identity.uid,
        username: 'admin',
        displayName: 'HIRAYA Admin',
        bigoId: 'HIRAYA-ADMIN',
        familyRole: 'Owner',
        isMuted: false,
        isAdmin: true,
      };
    } else {
      throw new HttpError(403, 'Complete your HIRAYA member profile first.');
    }
  } else {
    const familyRole = String(userDoc.familyRole || 'Member');
    const accountStatus = String(userDoc.accountStatus || 'pending');
    const isAdmin =
      isBootstrappedAdmin ||
      ['Owner', 'Head Founder', 'Founder', 'Manager'].includes(familyRole);

    if (accountStatus !== 'approved' && !isAdmin) {
      throw new HttpError(403, 'Your HIRAYA member account is not approved.');
    }

    profile = {
      uid: identity.uid,
      username: String(userDoc.username || 'member'),
      displayName: String(userDoc.displayName || 'HIRAYA Member'),
      bigoId: String(userDoc.bigoId || ''),
      familyRole,
      isMuted: Boolean(userDoc.isMuted),
      isAdmin,
    };
  }

  if (verifiedMemberCache.size >= 500) {
    const oldestKey = verifiedMemberCache.keys().next().value;
    if (oldestKey) verifiedMemberCache.delete(oldestKey);
  }
  verifiedMemberCache.set(identity.uid, {
    profile,
    expiresAt: Date.now() + MEMBER_PROFILE_CACHE_TTL_MS,
  });
  return profile;
}

export function getIntegrationsStatusPayload() {
  const cloudinaryMissing: string[] = [];
  if (!process.env.CLOUDINARY_CLOUD_NAME) {
    cloudinaryMissing.push('CLOUDINARY_CLOUD_NAME');
  }
  if (!process.env.CLOUDINARY_API_KEY) {
    cloudinaryMissing.push('CLOUDINARY_API_KEY');
  }
  if (!process.env.CLOUDINARY_API_SECRET) {
    cloudinaryMissing.push('CLOUDINARY_API_SECRET');
  }

  const livekitMissing: string[] = [];
  if (!process.env.LIVEKIT_URL) livekitMissing.push('LIVEKIT_URL');
  if (!process.env.LIVEKIT_API_KEY) livekitMissing.push('LIVEKIT_API_KEY');
  if (!process.env.LIVEKIT_API_SECRET) {
    livekitMissing.push('LIVEKIT_API_SECRET');
  }

  const fb = getFirebaseServerConfig();
  const firebaseMissing: string[] = [];
  if (!fb.projectId) firebaseMissing.push('FIREBASE_PROJECT_ID');
  if (!fb.apiKey) firebaseMissing.push('VITE_FIREBASE_API_KEY');

  const paymongoMissing: string[] = [];
  if (!process.env.PAYMONGO_SECRET_KEY) paymongoMissing.push('PAYMONGO_SECRET_KEY');
  if (!process.env.PAYMONGO_WEBHOOK_SECRET) {
    paymongoMissing.push('PAYMONGO_WEBHOOK_SECRET');
  }

  const geminiMissing: string[] = [];
  if (!process.env.GEMINI_API_KEY) geminiMissing.push('GEMINI_API_KEY');

  const youtubeMissing: string[] = [];
  if (!process.env.YOUTUBE_API_KEY) youtubeMissing.push('YOUTUBE_API_KEY');

  const serviceAccountConfigured = Boolean(getServiceAccountCredentials());

  return {
    cloudinaryConfigured: cloudinaryMissing.length === 0,
    livekitConfigured: livekitMissing.length === 0,
    firebaseConfigured: firebaseMissing.length === 0,
    rtdbConfigured: Boolean(fb.databaseURL),
    paymongoConfigured: Boolean(process.env.PAYMONGO_SECRET_KEY),
    paymongoWebhookConfigured:
      Boolean(process.env.PAYMONGO_SECRET_KEY) &&
      Boolean(process.env.PAYMONGO_WEBHOOK_SECRET),
    geminiModerationConfigured: geminiMissing.length === 0,
    youtubeConfigured: youtubeMissing.length === 0,
    firestoreServiceAccountConfigured: serviceAccountConfigured,
    missingEnv: {
      cloudinary: cloudinaryMissing,
      livekit: livekitMissing,
      firebase: firebaseMissing,
      paymongo: paymongoMissing,
      gemini: geminiMissing,
      youtube: youtubeMissing,
    },
  };
}

export async function createSignedCloudinaryPayload(
  identity: VerifiedMemberIdentity,
  body: { folder?: unknown; resourceType?: unknown }
) {
  const member = await verifyApprovedMemberProfile(identity);
  if (member.isMuted && !member.isAdmin) {
    throw new HttpError(403, 'Muted accounts cannot upload media.');
  }

  const cloudName = (process.env.CLOUDINARY_CLOUD_NAME || '').trim();
  const apiKey = (process.env.CLOUDINARY_API_KEY || '').trim();
  const apiSecret = (process.env.CLOUDINARY_API_SECRET || '').trim();
  if (!cloudName || !apiKey || !apiSecret) {
    throw new HttpError(
      503,
      'Cloudinary server credentials are not configured.',
      ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET']
    );
  }

  const folder =
    typeof body.folder === 'string' && ALLOWED_CLOUDINARY_FOLDERS.has(body.folder)
      ? body.folder
      : 'hiraya/media';
  const resourceType = body.resourceType === 'video' ? 'video' : 'image';
  const timestamp = Math.floor(Date.now() / 1000);
  const paramsToSign = `folder=${folder}&timestamp=${timestamp}`;
  const signature = crypto
    .createHash('sha1')
    .update(`${paramsToSign}${apiSecret}`)
    .digest('hex');

  return {
    cloudName,
    apiKey,
    timestamp,
    folder,
    resourceType,
    signature,
  };
}

export async function createLiveKitRoomToken(
  identity: VerifiedMemberIdentity,
  body: { roomId?: unknown; wantPublish?: unknown }
) {
  const livekitUrl = (process.env.LIVEKIT_URL || '').trim();
  const livekitApiKey = (process.env.LIVEKIT_API_KEY || '').trim();
  const livekitApiSecret = (process.env.LIVEKIT_API_SECRET || '').trim();

  if (!livekitUrl || !livekitApiKey || !livekitApiSecret) {
    throw new HttpError(
      503,
      'LiveKit server credentials are not configured.',
      ['LIVEKIT_URL', 'LIVEKIT_API_KEY', 'LIVEKIT_API_SECRET']
    );
  }

  const roomId = typeof body.roomId === 'string' ? body.roomId.trim() : '';
  if (!/^[a-zA-Z0-9_-]{2,64}$/.test(roomId)) {
    throw new HttpError(400, 'Invalid LiveKit room ID.');
  }

  const [member, room] = await Promise.all([
    verifyApprovedMemberProfile(identity),
    fetchFirestoreDocument(`liveRooms/${roomId}`, identity.rawToken),
  ]);

  if (!room) {
    throw new HttpError(404, 'Live room does not exist.');
  }
  if (!room.isActive) {
    throw new HttpError(404, 'This live room has already ended.');
  }

  const hostUid = String(room.hostUid || '');
  const adminIds = Array.isArray(room.adminIds)
    ? room.adminIds.filter((id): id is string => typeof id === 'string')
    : [];
  const kickedUids = Array.isArray(room.kickedUids)
    ? room.kickedUids.filter((id): id is string => typeof id === 'string')
    : [];
  const roomType = String(room.roomType || 'camera');
  const isRestricted = Boolean(room.isRestricted);
  const isPrivileged = member.isAdmin || hostUid === member.uid;

  if (member.uid !== hostUid) {
    const isKickedFast =
      isUserKickedInMemory(roomId, member.uid) || kickedUids.includes(member.uid);
    const isKickedInMessages =
      isKickedFast ||
      (await checkFirestoreRoomKickRecord(
        roomId,
        member.uid,
        hostUid,
        adminIds,
        identity.rawToken
      ));
    if (isKickedInMessages) {
      throw new HttpError(
        403,
        'You were removed from this live room and cannot rejoin until the host starts a new live.'
      );
    }
  }

  if (isRestricted && !isPrivileged) {
    throw new HttpError(
      403,
      'This room is restricted to HIRAYA leadership (Owner, Founders, Managers).'
    );
  }

  const canPublish =
    Boolean(body.wantPublish) && (!member.isMuted || isPrivileged);

  const token = new AccessToken(livekitApiKey, livekitApiSecret, {
    identity: member.uid,
    name: member.displayName,
    ttl: '2h',
    metadata: JSON.stringify({
      username: member.username,
      bigoId: member.bigoId,
      familyRole: member.familyRole,
      roomType,
    }),
  });

  token.addGrant({
    room: roomId,
    roomJoin: true,
    canPublish,
    canSubscribe: true,
    canPublishData: true,
    roomAdmin: isPrivileged,
  });

  const jwt = await token.toJwt();
  return {
    token: jwt,
    url: livekitUrl,
    roomName: roomId,
    roomType,
    identity: member.uid,
    canPublish,
  };
}

export class HttpError extends Error {
  status: number;
  missingEnv?: string[];

  constructor(status: number, message: string, missingEnv?: string[]) {
    super(message);
    this.status = status;
    this.missingEnv = missingEnv;
  }
}
