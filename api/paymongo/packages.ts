import type { IncomingMessage, ServerResponse } from 'node:http';
import { AUTHORITATIVE_DIAMOND_PACKAGES } from '../../server/paymongoService.ts';

export default function handler(
  _req: IncomingMessage,
  res: ServerResponse
) {
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify({ packages: AUTHORITATIVE_DIAMOND_PACKAGES }));
}
