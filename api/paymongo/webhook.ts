import type { IncomingMessage, ServerResponse } from 'node:http';
import { HttpError } from '../../server/authAndConfig.ts';
import { handlePaymongoWebhook } from '../../server/paymongoService.ts';

export const config = {
  api: {
    bodyParser: false,
  },
};

async function readRawBody(
  req: IncomingMessage & { body?: unknown; rawBody?: Buffer }
): Promise<Buffer> {
  if (Buffer.isBuffer(req.rawBody)) return req.rawBody;
  if (Buffer.isBuffer(req.body)) return req.body;
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  if (chunks.length > 0) {
    return Buffer.concat(chunks);
  }
  if (typeof req.body === 'string') {
    return Buffer.from(req.body, 'utf8');
  }
  if (req.body && typeof req.body === 'object') {
    return Buffer.from(JSON.stringify(req.body), 'utf8');
  }
  return Buffer.alloc(0);
}

export default async function handler(
  req: IncomingMessage & { body?: unknown; rawBody?: Buffer; method?: string },
  res: ServerResponse
) {
  res.setHeader('Content-Type', 'application/json');
  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.end(JSON.stringify({ error: 'Method not allowed' }));
    return;
  }

  try {
    const rawBody = await readRawBody(req);
    const sigHeader = req.headers['paymongo-signature'];
    const signature = Array.isArray(sigHeader) ? sigHeader[0] : sigHeader;
    const result = await handlePaymongoWebhook(rawBody, signature);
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
