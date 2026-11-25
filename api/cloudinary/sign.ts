import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  createSignedCloudinaryPayload,
  HttpError,
  verifyBearerIdentity,
} from '../../server/authAndConfig.ts';

async function readJsonBody(req: IncomingMessage & { body?: unknown }): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString('utf-8').trim();
  if (!raw) return {};
  return JSON.parse(raw) as Record<string, unknown>;
}

export default async function handler(
  req: IncomingMessage & { body?: unknown; method?: string },
  res: ServerResponse
) {
  res.setHeader('Content-Type', 'application/json');
  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.end(JSON.stringify({ error: 'Method not allowed' }));
    return;
  }

  try {
    const identity = await verifyBearerIdentity(req.headers.authorization);
    const body = await readJsonBody(req);
    const signed = await createSignedCloudinaryPayload(identity, body);
    res.statusCode = 200;
    res.end(JSON.stringify(signed));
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
