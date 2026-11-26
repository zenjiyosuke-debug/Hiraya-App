import type { IncomingMessage, ServerResponse } from 'node:http';
import { HttpError, verifyBearerIdentity } from '../../server/authAndConfig.ts';
import { searchYouTubeVideosForMember } from '../../server/youtubeService.ts';

export default async function handler(
  req: IncomingMessage & { url?: string; method?: string; query?: Record<string, unknown> },
  res: ServerResponse
) {
  res.setHeader('Content-Type', 'application/json');
  if (req.method !== 'GET') {
    res.statusCode = 405;
    res.end(JSON.stringify({ error: 'Method not allowed' }));
    return;
  }

  try {
    const identity = await verifyBearerIdentity(req.headers.authorization);
    let qParam: unknown = req.query?.q;
    if (qParam === undefined && typeof req.url === 'string') {
      const parsed = new URL(req.url, 'http://localhost');
      qParam = parsed.searchParams.get('q') ?? '';
    }
    const result = await searchYouTubeVideosForMember(identity, qParam);
    res.statusCode = 200;
    res.end(JSON.stringify(result));
  } catch (err) {
    if (err instanceof HttpError) {
      res.statusCode = err.status;
      res.end(JSON.stringify({ error: err.message, missingEnv: err.missingEnv }));
      return;
    }
    res.statusCode = 500;
    res.end(
      JSON.stringify({
        error: err instanceof Error ? err.message : 'Internal server error',
      })
    );
  }
}
