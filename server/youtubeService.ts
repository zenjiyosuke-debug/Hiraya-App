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

export async function searchYouTubeVideosForMember(
  identity: VerifiedMemberIdentity,
  rawQuery: unknown
): Promise<{ items: YouTubeSearchVideoResult[] }> {
  await verifyApprovedMemberProfile(identity);

  const apiKey = (process.env.YOUTUBE_API_KEY || '').trim();
  if (!apiKey) {
    throw new HttpError(
      503,
      'YouTube API key is not configured on the server.',
      ['YOUTUBE_API_KEY']
    );
  }

  const queryText = typeof rawQuery === 'string' ? rawQuery.trim().slice(0, 160) : '';
  if (!queryText) {
    throw new HttpError(400, 'Please enter a YouTube search query or link.');
  }

  const directVideoId = extractYouTubeVideoId(queryText);

  if (directVideoId) {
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

    if (!resp.ok) {
      throw new HttpError(
        resp.status >= 400 && resp.status < 500 ? resp.status : 502,
        payload.error?.message || 'YouTube lookup failed.'
      );
    }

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
    return { items };
  }

  const params = new URLSearchParams({
    part: 'snippet',
    type: 'video',
    videoEmbeddable: 'true',
    maxResults: '12',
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
    throw new HttpError(
      resp.status >= 400 && resp.status < 500 ? resp.status : 502,
      payload.error?.message || 'YouTube search failed.'
    );
  }

  const seen = new Set<string>();
  const items: YouTubeSearchVideoResult[] = [];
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

  return { items };
}
