import {
  HttpError,
  verifyApprovedMemberProfile,
  type VerifiedMemberIdentity,
} from './authAndConfig.ts';

export interface YouTubeSearchVideoResult {
  videoId: string;
  title: string;
  channelTitle: string;
  thumbnailUrl: string;
  publishedAt: string;
}

const YOUTUBE_VIDEO_ID_RE = /^[a-zA-Z0-9_-]{11}$/;
const YT_CACHE_TTL_MS = 180_000;
const YT_CACHE_MAX_ENTRIES = 100;

interface YouTubeCacheEntry {
  items: YouTubeSearchVideoResult[];
  expiresAt: number;
}

const youtubeSearchCache = new Map<string, YouTubeCacheEntry>();
const youtubeInFlight = new Map<string, Promise<{ items: YouTubeSearchVideoResult[] }>>();

function getCachedYouTubeSearch(key: string): YouTubeSearchVideoResult[] | null {
  const entry = youtubeSearchCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    youtubeSearchCache.delete(key);
    return null;
  }
  // Refresh LRU recency
  youtubeSearchCache.delete(key);
  youtubeSearchCache.set(key, entry);
  return entry.items;
}

function setCachedYouTubeSearch(key: string, items: YouTubeSearchVideoResult[]): void {
  if (youtubeSearchCache.size >= YT_CACHE_MAX_ENTRIES) {
    const oldest = youtubeSearchCache.keys().next().value;
    if (oldest !== undefined) {
      youtubeSearchCache.delete(oldest);
    }
  }
  youtubeSearchCache.set(key, {
    items,
    expiresAt: Date.now() + YT_CACHE_TTL_MS,
  });
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function extractYouTubeVideoId(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (YOUTUBE_VIDEO_ID_RE.test(trimmed)) return trimmed;

  try {
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const url = new URL(withProto);
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    if (host === 'youtu.be') {
      const seg = url.pathname.split('/').filter(Boolean)[0] || '';
      return YOUTUBE_VIDEO_ID_RE.test(seg) ? seg : null;
    }
    if (
      host === 'youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'music.youtube.com' ||
      host === 'youtube-nocookie.com'
    ) {
      const vParam = url.searchParams.get('v') || '';
      if (YOUTUBE_VIDEO_ID_RE.test(vParam)) return vParam;
      const segments = url.pathname.split('/').filter(Boolean);
      if (
        segments.length >= 2 &&
        ['embed', 'shorts', 'live', 'v'].includes(segments[0]) &&
        YOUTUBE_VIDEO_ID_RE.test(segments[1])
      ) {
        return segments[1];
      }
    }
  } catch {
    return null;
  }
  return null;
}

function sanitizeThumbnailUrl(
  thumbnails:
    | {
        high?: { url?: unknown };
        medium?: { url?: unknown };
        default?: { url?: unknown };
      }
    | undefined,
  videoId: string
): string {
  const candidates = [
    thumbnails?.medium?.url,
    thumbnails?.high?.url,
    thumbnails?.default?.url,
  ];
  for (const cand of candidates) {
    if (typeof cand === 'string' && cand.startsWith('https://')) {
      return cand.slice(0, 512);
    }
  }
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

function collectVideoRenderersFromYtInitialData(
  node: unknown,
  out: YouTubeSearchVideoResult[],
  seen: Set<string>,
  limit: number
): void {
  if (!node || typeof node !== 'object' || out.length >= limit) return;

  if (Array.isArray(node)) {
    for (const item of node) {
      if (out.length >= limit) break;
      collectVideoRenderersFromYtInitialData(item, out, seen, limit);
    }
    return;
  }

  const record = node as Record<string, unknown>;
  const vr = record.videoRenderer as Record<string, unknown> | undefined;
  if (vr && typeof vr === 'object') {
    const videoId = typeof vr.videoId === 'string' ? vr.videoId : '';
    if (YOUTUBE_VIDEO_ID_RE.test(videoId) && !seen.has(videoId)) {
      seen.add(videoId);
      const titleObj = vr.title as
        | { simpleText?: unknown; runs?: Array<{ text?: unknown }> }
        | undefined;
      const rawTitle =
        typeof titleObj?.simpleText === 'string'
          ? titleObj.simpleText
          : Array.isArray(titleObj?.runs)
            ? titleObj.runs.map((r) => String(r?.text || '')).join('')
            : 'YouTube Video';

      const ownerObj = (vr.ownerText ?? vr.longBylineText ?? vr.shortBylineText) as
        | { simpleText?: unknown; runs?: Array<{ text?: unknown }> }
        | undefined;
      const rawChannel =
        typeof ownerObj?.simpleText === 'string'
          ? ownerObj.simpleText
          : Array.isArray(ownerObj?.runs)
            ? String(ownerObj.runs[0]?.text || 'YouTube')
            : 'YouTube';

      const thumbObj = vr.thumbnail as
        | { thumbnails?: Array<{ url?: unknown }> }
        | undefined;
      const thumbList = Array.isArray(thumbObj?.thumbnails) ? thumbObj.thumbnails : [];
      const bestThumb =
        thumbList
          .map((t) => (typeof t?.url === 'string' ? t.url : ''))
          .find((u) => u.startsWith('https://')) ||
        `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

      const publishedObj = vr.publishedTimeText as { simpleText?: unknown } | undefined;
      const publishedAt =
        typeof publishedObj?.simpleText === 'string'
          ? publishedObj.simpleText.slice(0, 40)
          : '';

      out.push({
        videoId,
        title: decodeHtmlEntities(rawTitle.trim().slice(0, 160) || 'YouTube Video'),
        channelTitle: decodeHtmlEntities(rawChannel.trim().slice(0, 100) || 'YouTube'),
        thumbnailUrl: bestThumb.slice(0, 512),
        publishedAt,
      });
    }
  }

  for (const val of Object.values(record)) {
    if (out.length >= limit) break;
    if (val && typeof val === 'object') {
      collectVideoRenderersFromYtInitialData(val, out, seen, limit);
    }
  }
}

async function searchYouTubeWebResults(
  queryText: string,
  limit = 25
): Promise<YouTubeSearchVideoResult[]> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7500);
    const resp = await fetch(
      `https://www.youtube.com/results?search_query=${encodeURIComponent(queryText)}&hl=en`,
      {
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36',
          'Accept-Language': 'en-US,en;q=0.9',
        },
      }
    );
    clearTimeout(timer);
    if (!resp.ok) return [];
    const html = await resp.text();
    const markers = [
      'var ytInitialData = ',
      'window["ytInitialData"] = ',
      'ytInitialData = ',
    ];
    let jsonStart = -1;
    for (const marker of markers) {
      const idx = html.indexOf(marker);
      if (idx >= 0) {
        const braceIdx = html.indexOf('{', idx + marker.length);
        if (braceIdx >= 0) {
          jsonStart = braceIdx;
          break;
        }
      }
    }
    if (jsonStart < 0) return [];

    // Walk balanced JSON braces cleanly to isolate ytInitialData payload
    let depth = 0;
    let inString = false;
    let escaped = false;
    let jsonEnd = -1;
    for (let i = jsonStart; i < html.length; i += 1) {
      const ch = html[i];
      if (inString) {
        if (escaped) {
          escaped = false;
        } else if (ch === '\\') {
          escaped = true;
        } else if (ch === '"') {
          inString = false;
        }
        continue;
      }
      if (ch === '"') {
        inString = true;
      } else if (ch === '{') {
        depth += 1;
      } else if (ch === '}') {
        depth -= 1;
        if (depth === 0) {
          jsonEnd = i + 1;
          break;
        }
      }
    }
    if (jsonEnd <= jsonStart) return [];

    const parsed = JSON.parse(html.slice(jsonStart, jsonEnd)) as unknown;
    const out: YouTubeSearchVideoResult[] = [];
    const seen = new Set<string>();
    collectVideoRenderersFromYtInitialData(parsed, out, seen, limit);
    return out;
  } catch {
    return [];
  }
}

export async function searchYouTubeVideosForMember(
  identity: VerifiedMemberIdentity,
  rawQuery: unknown
): Promise<{ items: YouTubeSearchVideoResult[] }> {
  await verifyApprovedMemberProfile(identity);

  const apiKey = (process.env.YOUTUBE_API_KEY || '').trim();
  const queryText = typeof rawQuery === 'string' ? rawQuery.trim().slice(0, 160) : '';
  if (!queryText) {
    throw new HttpError(400, 'Please enter a YouTube search query or link.');
  }

  const cacheKey = queryText.toLowerCase();
  const cached = getCachedYouTubeSearch(cacheKey);
  if (cached) {
    return { items: cached };
  }

  const existingInFlight = youtubeInFlight.get(cacheKey);
  if (existingInFlight) {
    return existingInFlight;
  }

  const runSearch = async (): Promise<{ items: YouTubeSearchVideoResult[] }> => {
    const directVideoId = extractYouTubeVideoId(queryText);

  if (directVideoId) {
    if (apiKey) {
      const params = new URLSearchParams({
        part: 'snippet',
        id: directVideoId,
        key: apiKey,
      });
      const resp = await fetch(`https://www.googleapis.com/youtube/v3/videos?${params.toString()}`);
      const payload = (await resp.json().catch(() => ({}))) as {
        error?: { message?: string };
        items?: Array<{
          id?: unknown;
          snippet?: {
            title?: unknown;
            channelTitle?: unknown;
            publishedAt?: unknown;
            thumbnails?: {
              high?: { url?: unknown };
              medium?: { url?: unknown };
              default?: { url?: unknown };
            };
          };
        }>;
      };

      if (resp.ok && (payload.items?.length ?? 0) > 0) {
        const items: YouTubeSearchVideoResult[] = [];
        for (const entry of payload.items ?? []) {
          const id = typeof entry.id === 'string' ? entry.id : '';
          if (!YOUTUBE_VIDEO_ID_RE.test(id)) continue;
          items.push({
            videoId: id,
            title: decodeHtmlEntities(
              String(entry.snippet?.title || 'YouTube Video').slice(0, 160)
            ),
            channelTitle: decodeHtmlEntities(
              String(entry.snippet?.channelTitle || 'YouTube').slice(0, 100)
            ),
            thumbnailUrl: sanitizeThumbnailUrl(entry.snippet?.thumbnails, id),
            publishedAt:
              typeof entry.snippet?.publishedAt === 'string'
                ? entry.snippet.publishedAt.slice(0, 40)
                : '',
          });
        }
        if (items.length > 0) return { items };
      }
    }

    // Fallback via official YouTube oEmbed for direct links
    try {
      const oembedResp = await fetch(
        `https://www.youtube.com/oembed?url=${encodeURIComponent(
          `https://www.youtube.com/watch?v=${directVideoId}`
        )}&format=json`
      );
      if (oembedResp.ok) {
        const data = (await oembedResp.json().catch(() => ({}))) as {
          title?: unknown;
          author_name?: unknown;
          thumbnail_url?: unknown;
        };
        return {
          items: [
            {
              videoId: directVideoId,
              title: decodeHtmlEntities(String(data.title || 'YouTube Video').slice(0, 160)),
              channelTitle: decodeHtmlEntities(String(data.author_name || 'YouTube').slice(0, 100)),
              thumbnailUrl:
                typeof data.thumbnail_url === 'string' && data.thumbnail_url.startsWith('https://')
                  ? data.thumbnail_url.slice(0, 512)
                  : `https://i.ytimg.com/vi/${directVideoId}/hqdefault.jpg`,
              publishedAt: '',
            },
          ],
        };
      }
    } catch {
      // Ignore oEmbed failure and return basic video entry
    }

    return {
      items: [
        {
          videoId: directVideoId,
          title: 'YouTube Video',
          channelTitle: 'YouTube',
          thumbnailUrl: `https://i.ytimg.com/vi/${directVideoId}/hqdefault.jpg`,
          publishedAt: '',
        },
      ],
    };
  }

  // Primary: Live YouTube.com search results (matches actual youtube.com search accurately)
  const webItems = await searchYouTubeWebResults(queryText, 25);
  if (webItems.length >= 10 || !apiKey) {
    if (webItems.length > 0) {
      return { items: webItems };
    }
    if (!apiKey) {
      throw new HttpError(
        503,
        'YouTube search is temporarily unavailable. Paste a YouTube video link or try again.'
      );
    }
  }

  // Secondary/Supplement: YouTube Data API v3 WITHOUT videoEmbeddable filter so all videos appear
  const params = new URLSearchParams({
    part: 'snippet',
    type: 'video',
    maxResults: '25',
    q: queryText,
    key: apiKey,
  });

  const resp = await fetch(`https://www.googleapis.com/youtube/v3/search?${params.toString()}`);
  const payload = (await resp.json().catch(() => ({}))) as {
    error?: { message?: string };
    items?: Array<{
      id?: { videoId?: unknown };
      snippet?: {
        title?: unknown;
        channelTitle?: unknown;
        publishedAt?: unknown;
        thumbnails?: {
          high?: { url?: unknown };
          medium?: { url?: unknown };
          default?: { url?: unknown };
        };
      };
    }>;
  };

  if (!resp.ok) {
    if (webItems.length > 0) return { items: webItems };
    throw new HttpError(
      resp.status >= 400 && resp.status < 500 ? resp.status : 502,
      payload.error?.message || 'YouTube search failed.'
    );
  }

  const seen = new Set<string>(webItems.map((item) => item.videoId));
  const items: YouTubeSearchVideoResult[] = [...webItems];
  for (const entry of payload.items ?? []) {
    const id = typeof entry.id?.videoId === 'string' ? entry.id.videoId : '';
    if (!YOUTUBE_VIDEO_ID_RE.test(id) || seen.has(id)) continue;
    seen.add(id);
    items.push({
      videoId: id,
      title: decodeHtmlEntities(
        String(entry.snippet?.title || 'YouTube Video').slice(0, 160)
      ),
      channelTitle: decodeHtmlEntities(
        String(entry.snippet?.channelTitle || 'YouTube').slice(0, 100)
      ),
      thumbnailUrl: sanitizeThumbnailUrl(entry.snippet?.thumbnails, id),
      publishedAt:
        typeof entry.snippet?.publishedAt === 'string'
          ? entry.snippet.publishedAt.slice(0, 40)
          : '',
    });
  }

  return { items: items.slice(0, 25) };
  };

  const promise = runSearch()
    .then((result) => {
      if (result.items.length > 0) {
        setCachedYouTubeSearch(cacheKey, result.items);
      }
      return result;
    })
    .finally(() => {
      youtubeInFlight.delete(cacheKey);
    });

  youtubeInFlight.set(cacheKey, promise);
  return promise;
}
