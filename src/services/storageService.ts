import {
  collection,
  doc,
  getDoc,
} from 'firebase/firestore';
import {
  getDownloadURL,
  ref as storageRef,
  uploadBytesResumable,
} from 'firebase/storage';
import {
  auth,
  db,
  getFirebaseStorageInstance,
  isFirebaseClientConfigured,
} from '../firebase';
import type { IntegrationStatus } from '../types/community';
import {
  fetchJsonDeduplicated,
  invalidateNetworkCache,
} from '../utils/networkClient';

const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/pjpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
  'image/bmp',
  'image/heic',
  'image/heif',
]);

const ALLOWED_IMAGE_EXT_RE = /\.(jpe?g|png|webp|gif|avif|bmp|heic|heif)$/i;
const MAX_INPUT_BYTES = 15 * 1024 * 1024;

export const MAX_AVATAR_URL_LEN = 65536;
export const MAX_COVER_URL_LEN = 204800;
export const MAX_CHAT_IMAGE_URL_LEN = 262144;
export const MAX_ROSTER_PHOTO_LEN = 131072;
export const MAX_CHAT_VIDEO_URL_LEN = 670000;
export const TNO_VIDEO_PREFIX = 'tno-video://';
export const AUTO_LOAD_VIDEO_LIMIT_BYTES = 25 * 1024 * 1024;

const MAX_VIDEO_INPUT_BYTES = 500 * 1024 * 1024; // 500 MB
const ALLOWED_VIDEO_EXT_RE = /\.(mp4|webm|mov|m4v|3gp|ogv)$/i;

let activeVideoUploads = 0;

export function hasActiveVideoUpload(): boolean {
  return activeVideoUploads > 0;
}

export function validateImageFile(file: File): string | null {
  const mime = (file.type || '').toLowerCase();
  const hasImageMime =
    mime.startsWith('image/') || ALLOWED_IMAGE_TYPES.has(mime);
  const hasImageExt = ALLOWED_IMAGE_EXT_RE.test(file.name || '');

  if (!hasImageMime && !hasImageExt) {
    return 'Please select a valid image file (JPEG, PNG, WebP, or GIF).';
  }
  if (file.size > MAX_INPUT_BYTES) {
    return 'Image file is too large (maximum 15 MB before compression).';
  }
  return null;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Unable to read image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Unable to read image file.'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(
        new Error(
          'Unable to process this image format. Please choose a JPEG, PNG, or WebP photo.'
        )
      );
    img.src = src;
  });
}

function encodeCanvas(
  img: HTMLImageElement,
  width: number,
  height: number,
  mimeType: 'image/webp' | 'image/jpeg',
  quality: number
): string {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to initialize image compressor.');
  }
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL(mimeType, quality);
}

async function compressImageToDataUrl(
  file: File,
  maxWidth: number,
  maxHeight: number,
  maxDataUrlLen: number
): Promise<string> {
  const validationError = validateImageFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  if (file.type === 'image/gif' && file.size <= Math.floor(maxDataUrlLen * 0.72)) {
    const gifUrl = await readFileAsDataUrl(file);
    if (gifUrl.length <= maxDataUrlLen && gifUrl.startsWith('data:image/')) {
      return gifUrl;
    }
  }

  const objectUrl = URL.createObjectURL(file);
  let img: HTMLImageElement;
  try {
    img = await loadImageElement(objectUrl);
  } catch {
    URL.revokeObjectURL(objectUrl);
    const rawDataUrl = await readFileAsDataUrl(file);
    img = await loadImageElement(rawDataUrl);
  }

  try {
    const baseRatio = Math.min(maxWidth / img.width, maxHeight / img.height, 1);
    const width = Math.max(1, Math.round(img.width * baseRatio));
    const height = Math.max(1, Math.round(img.height * baseRatio));

    const qualities = [0.84, 0.72, 0.6, 0.48, 0.36];
    const scaleSteps = [1, 0.8, 0.64, 0.5];

    for (const scale of scaleSteps) {
      const targetW = Math.max(64, Math.round(width * scale));
      const targetH = Math.max(64, Math.round(height * scale));

      for (const q of qualities) {
        const webpUrl = encodeCanvas(img, targetW, targetH, 'image/webp', q);
        if (
          webpUrl.startsWith('data:image/webp') &&
          webpUrl.length <= maxDataUrlLen
        ) {
          return webpUrl;
        }

        const jpegUrl = encodeCanvas(img, targetW, targetH, 'image/jpeg', q);
        if (
          jpegUrl.startsWith('data:image/jpeg') &&
          jpegUrl.length <= maxDataUrlLen
        ) {
          return jpegUrl;
        }
      }
    }

    throw new Error(
      'Image could not be compressed small enough. Please choose a smaller photo.'
    );
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

let cachedIntegrationsStatus: IntegrationStatus | null = null;
let cachedIntegrationsFetchedAt = 0;

const DEFAULT_INTEGRATIONS_STATUS: IntegrationStatus = {
  cloudinaryConfigured: false,
  livekitConfigured: false,
  firebaseConfigured: isFirebaseClientConfigured(),
  rtdbConfigured: false,
  missingEnv: {
    cloudinary: [
      'CLOUDINARY_CLOUD_NAME',
      'CLOUDINARY_API_KEY',
      'CLOUDINARY_API_SECRET',
    ],
    livekit: ['LIVEKIT_URL', 'LIVEKIT_API_KEY', 'LIVEKIT_API_SECRET'],
    firebase: [],
  },
};

export async function fetchIntegrationsStatus(
  forceRefresh = false
): Promise<IntegrationStatus> {
  if (forceRefresh) {
    invalidateNetworkCache('integrations-status');
  } else if (
    cachedIntegrationsStatus &&
    Date.now() - cachedIntegrationsFetchedAt < 60_000
  ) {
    return cachedIntegrationsStatus;
  }

  try {
    const json = await fetchJsonDeduplicated<IntegrationStatus>(
      '/api/integrations/status',
      {
        cache: 'no-store',
        cacheTtlMs: forceRefresh ? 0 : 60_000,
        dedupeKey: 'integrations-status',
        timeoutMs: 8_000,
        retries: 1,
        retryDelayMs: 250,
      }
    );
    cachedIntegrationsStatus = json;
    cachedIntegrationsFetchedAt = Date.now();
    return json;
  } catch {
    return DEFAULT_INTEGRATIONS_STATUS;
  }
}

async function getFirebaseIdToken(): Promise<string | null> {
  const user = auth.currentUser;
  if (!user) return null;
  try {
    return await user.getIdToken();
  } catch {
    return null;
  }
}

export type CloudinaryFolder =
  | 'tno/avatars'
  | 'tno/covers'
  | 'tno/media'
  | 'tno/chat'
  | 'hiraya/avatars'
  | 'hiraya/covers'
  | 'hiraya/media'
  | 'hiraya/chat'
  | 'hiraya/live-covers';

interface CloudinarySignResponse {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  folder: string;
  resourceType: 'image' | 'video';
  signature: string;
}

export async function uploadViaCloudinary(
  file: File,
  folder: CloudinaryFolder,
  resourceType: 'image' | 'video',
  onProgress?: (percent: number) => void
): Promise<string | null> {
  const token = await getFirebaseIdToken();
  if (!token) {
    return null;
  }

  const status = await fetchIntegrationsStatus();
  if (!status.cloudinaryConfigured) {
    return null;
  }

  const signRes = await fetch('/api/cloudinary/sign', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ folder, resourceType }),
  });

  if (signRes.status === 503) {
    return null;
  }

  if (!signRes.ok) {
    const errBody = (await signRes.json().catch(() => ({}))) as {
      error?: string;
    };
    throw new Error(errBody.error || 'Unable to authorize Cloudinary upload.');
  }

  const signed = (await signRes.json()) as CloudinarySignResponse;
  const uploadUrl = `https://api.cloudinary.com/v1_1/${encodeURIComponent(
    signed.cloudName
  )}/${signed.resourceType}/upload`;

  const formData = new FormData();
  formData.append('file', file);
  formData.append('api_key', signed.apiKey);
  formData.append('timestamp', String(signed.timestamp));
  formData.append('folder', signed.folder);
  formData.append('signature', signed.signature);

  return new Promise<string>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', uploadUrl);

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && ev.total > 0) {
        const pct = Math.min(
          99,
          Math.max(1, Math.round((ev.loaded / ev.total) * 99))
        );
        onProgress?.(pct);
      }
    };

    xhr.onload = () => {
      try {
        const parsed = JSON.parse(xhr.responseText || '{}') as {
          secure_url?: string;
          error?: { message?: string };
        };
        if (xhr.status >= 200 && xhr.status < 300 && parsed.secure_url) {
          onProgress?.(100);
          resolve(parsed.secure_url);
          return;
        }
        reject(
          new Error(
            parsed.error?.message || `Cloudinary upload failed (${xhr.status}).`
          )
        );
      } catch {
        reject(new Error(`Cloudinary upload failed (${xhr.status}).`));
      }
    };

    xhr.onerror = () => {
      reject(new Error('Network error while uploading media to Cloudinary.'));
    };

    xhr.send(formData);
  });
}

async function uploadImageViaFirebaseStorage(
  uid: string,
  folder: 'users' | 'chat',
  file: File,
  onProgress?: (percent: number) => void
): Promise<string | null> {
  const storage = getFirebaseStorageInstance();
  if (!storage || !auth.currentUser || file.size > 5 * 1024 * 1024) {
    return null;
  }

  const extMatch = /\.([a-zA-Z0-9]{1,8})$/.exec(file.name || '');
  const ext = extMatch ? extMatch[1].toLowerCase() : 'webp';
  const targetRef = storageRef(
    storage,
    `${folder}/${uid}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`
  );

  return new Promise<string | null>((resolve) => {
    const task = uploadBytesResumable(targetRef, file, {
      contentType: file.type || 'image/jpeg',
    });

    const timer = window.setTimeout(() => {
      task.cancel();
      resolve(null);
    }, 10_000);

    task.on(
      'state_changed',
      (snap) => {
        if (snap.totalBytes > 0) {
          const pct = Math.min(
            99,
            Math.max(1, Math.round((snap.bytesTransferred / snap.totalBytes) * 99))
          );
          onProgress?.(pct);
        }
      },
      () => {
        window.clearTimeout(timer);
        resolve(null);
      },
      async () => {
        window.clearTimeout(timer);
        try {
          const url = await getDownloadURL(task.snapshot.ref);
          onProgress?.(100);
          resolve(url);
        } catch {
          resolve(null);
        }
      }
    );
  });
}

export async function uploadProfilePicture(
  uid: string,
  file: File
): Promise<string> {
  const err = validateImageFile(file);
  if (err) throw new Error(err);

  const cloudUrl = await uploadViaCloudinary(file, 'hiraya/avatars', 'image').catch(
    () => null
  );
  if (cloudUrl) return cloudUrl;

  const fbUrl = await uploadImageViaFirebaseStorage(
    uid || 'member',
    'users',
    file
  ).catch(() => null);
  if (fbUrl) return fbUrl;

  return compressImageToDataUrl(file, 256, 256, MAX_AVATAR_URL_LEN - 512);
}

export async function uploadCoverPhoto(
  uid: string,
  file: File
): Promise<string> {
  const err = validateImageFile(file);
  if (err) throw new Error(err);

  const cloudUrl = await uploadViaCloudinary(file, 'hiraya/covers', 'image').catch(
    () => null
  );
  if (cloudUrl) return cloudUrl;

  const fbUrl = await uploadImageViaFirebaseStorage(
    uid || 'member',
    'users',
    file
  ).catch(() => null);
  if (fbUrl) return fbUrl;

  return compressImageToDataUrl(file, 960, 480, MAX_COVER_URL_LEN - 1024);
}

export async function uploadLiveCover(
  uid: string,
  file: File
): Promise<string> {
  const err = validateImageFile(file);
  if (err) throw new Error(err);

  const cloudUrl = await uploadViaCloudinary(
    file,
    'hiraya/live-covers',
    'image'
  ).catch(() => null);
  if (cloudUrl) return cloudUrl;

  const fbUrl = await uploadImageViaFirebaseStorage(
    uid || 'member',
    'users',
    file
  ).catch(() => null);
  if (fbUrl) return fbUrl;

  return compressImageToDataUrl(file, 720, 720, MAX_ROSTER_PHOTO_LEN - 1024);
}

export async function uploadChatImage(
  uid: string,
  file: File
): Promise<string> {
  const err = validateImageFile(file);
  if (err) throw new Error(err);

  const cloudUrl = await uploadViaCloudinary(file, 'hiraya/chat', 'image').catch(
    () => null
  );
  if (cloudUrl) return cloudUrl;

  const fbUrl = await uploadImageViaFirebaseStorage(
    uid || 'member',
    'chat',
    file
  ).catch(() => null);
  if (fbUrl) return fbUrl;

  return compressImageToDataUrl(file, 960, 960, MAX_CHAT_IMAGE_URL_LEN - 1024);
}

export async function uploadRosterPhoto(file: File): Promise<string> {
  const err = validateImageFile(file);
  if (err) throw new Error(err);

  const cloudUrl = await uploadViaCloudinary(file, 'hiraya/avatars', 'image').catch(
    () => null
  );
  if (cloudUrl) return cloudUrl;

  const uid = auth.currentUser?.uid || 'admin';
  const fbUrl = await uploadImageViaFirebaseStorage(uid, 'users', file).catch(
    () => null
  );
  if (fbUrl) return fbUrl;

  return compressImageToDataUrl(file, 512, 512, MAX_ROSTER_PHOTO_LEN - 1024);
}

export async function uploadEventBannerPhoto(file: File): Promise<string> {
  const err = validateImageFile(file);
  if (err) throw new Error(err);

  const cloudUrl = await uploadViaCloudinary(file, 'hiraya/covers', 'image').catch(
    () => null
  );
  if (cloudUrl) return cloudUrl;

  const uid = auth.currentUser?.uid || 'admin';
  const fbUrl = await uploadImageViaFirebaseStorage(uid, 'users', file).catch(
    () => null
  );
  if (fbUrl) return fbUrl;

  return compressImageToDataUrl(file, 720, 420, 90_000);
}

export function formatVideoBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
  const mb = bytes / (1024 * 1024);
  if (mb >= 100) return `${Math.round(mb)} MB`;
  if (mb >= 1) return `${mb.toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function validateVideoFile(file: File): string | null {
  const mime = (file.type || '').toLowerCase();
  const hasVideoMime = mime.startsWith('video/');
  const hasVideoExt = ALLOWED_VIDEO_EXT_RE.test(file.name || '');

  if (!hasVideoMime && !hasVideoExt) {
    return 'Please select a valid video file (MP4, WebM, or MOV).';
  }
  if (file.size <= 0) {
    return 'Selected video file is empty.';
  }
  if (file.size > MAX_VIDEO_INPUT_BYTES) {
    return 'Video file is too large (maximum 500 MB).';
  }
  return null;
}

export async function uploadChatVideo(
  _uid: string,
  file: File,
  onProgress?: (percent: number) => void
): Promise<string> {
  const validationError = validateVideoFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  activeVideoUploads += 1;
  try {
    const cloudVideoUrl = await uploadViaCloudinary(
      file,
      'hiraya/chat',
      'video',
      onProgress
    );
    if (cloudVideoUrl) {
      return cloudVideoUrl;
    }

    throw new Error(
      'Video uploads require Cloudinary credentials (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET).'
    );
  } finally {
    activeVideoUploads = Math.max(0, activeVideoUploads - 1);
  }
}

// -----------------------------------------------------------------------------
// Legacy Firestore Chunked Video Resolver (backward compatibility for existing tno-video:// URLs)
// -----------------------------------------------------------------------------
export interface VideoAssetMeta {
  mimeType: string;
  totalChunks: number;
  totalBytes: number;
}

const resolvedVideoUrlCache = new Map<string, string>();
const videoMetaCache = new Map<string, VideoAssetMeta>();

function extractVideoAssetId(src: string): string | null {
  if (!src.startsWith(TNO_VIDEO_PREFIX)) return null;
  const id = src.slice(TNO_VIDEO_PREFIX.length).trim();
  return /^[a-zA-Z0-9_-]{1,128}$/.test(id) ? id : null;
}

function base64ToUint8Array(b64: string): Uint8Array {
  const bin = window.atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

export function getCachedTnoVideoUrl(src: string): string | null {
  if (!src) return null;
  if (!src.startsWith(TNO_VIDEO_PREFIX)) return src;
  return resolvedVideoUrlCache.get(src) ?? null;
}

export async function getTnoVideoMeta(src: string): Promise<VideoAssetMeta> {
  if (!src) throw new Error('Invalid video URL.');
  if (!src.startsWith(TNO_VIDEO_PREFIX)) {
    return { mimeType: 'video/mp4', totalChunks: 1, totalBytes: 0 };
  }

  const cached = videoMetaCache.get(src);
  if (cached) return cached;

  const assetId = extractVideoAssetId(src);
  if (!assetId) throw new Error('Invalid video reference.');

  const snap = await getDoc(doc(db, 'videoAssets', assetId));
  if (!snap.exists()) {
    throw new Error('Video asset is no longer available.');
  }
  const d = snap.data();
  const meta: VideoAssetMeta = {
    mimeType: String(d.mimeType || 'video/mp4'),
    totalChunks: Number(d.totalChunks || 1),
    totalBytes: Number(d.totalBytes || 0),
  };
  videoMetaCache.set(src, meta);
  return meta;
}

export async function resolveTnoVideoUrl(
  src: string,
  onProgress?: (percent: number) => void
): Promise<string> {
  if (!src) return '';
  if (!src.startsWith(TNO_VIDEO_PREFIX)) {
    onProgress?.(100);
    return src;
  }

  const cached = resolvedVideoUrlCache.get(src);
  if (cached) {
    onProgress?.(100);
    return cached;
  }

  const assetId = extractVideoAssetId(src);
  if (!assetId) throw new Error('Invalid video reference.');

  const meta = await getTnoVideoMeta(src);
  const parts: BlobPart[] = new Array(meta.totalChunks);
  const chunksCol = collection(db, 'videoAssets', assetId, 'chunks');

  for (let i = 0; i < meta.totalChunks; i++) {
    const chunkSnap = await getDoc(doc(chunksCol, String(i)));
    if (!chunkSnap.exists()) {
      throw new Error(`Missing video chunk ${i + 1}/${meta.totalChunks}.`);
    }
    const rawData = String(chunkSnap.data().data || '');
    parts[i] = new Uint8Array(base64ToUint8Array(rawData));
    onProgress?.(Math.round(((i + 1) / meta.totalChunks) * 100));
  }

  const blob = new Blob(parts, { type: meta.mimeType });
  const blobUrl = URL.createObjectURL(blob);
  resolvedVideoUrlCache.set(src, blobUrl);
  return blobUrl;
}
