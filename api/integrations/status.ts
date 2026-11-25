import type { IncomingMessage, ServerResponse } from 'node:http';
import { getIntegrationsStatusPayload } from '../../server/authAndConfig.ts';

export default function handler(
  _req: IncomingMessage,
  res: ServerResponse & { status?: (code: number) => void; json?: (data: unknown) => void }
) {
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(getIntegrationsStatusPayload()));
}
