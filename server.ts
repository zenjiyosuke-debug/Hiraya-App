import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import zlib from 'node:zlib';
import {
  createLiveKitRoomToken,
  createSignedCloudinaryPayload,
  getIntegrationsStatusPayload,
  HttpError,
  verifyBearerIdentity,
} from './server/authAndConfig.ts';
import { analyzeContentForModeration } from './server/moderationService.ts';
import { searchYouTubeVideosForMember } from './server/youtubeService.ts';
import {
  AUTHORITATIVE_DIAMOND_PACKAGES,
  createPaymongoCheckoutSession,
  handlePaymongoWebhook,
  verifyPaymongoCheckoutReturn,
} from './server/paymongoService.ts';
import {
  parseRankingCategory,
  parseRankingPeriod,
  rankingEngine,
} from './server/rankingService.ts';
import { economyEngine } from './server/economyService.ts';
import {
  handleEndRoomRequest,
  handleKickFromRoomRequest,
  recordHostHeartbeat,
  startHostHeartbeatWatchdog,
} from './server/roomLifecycleService.ts';
import { discoveryAndPkEngine } from './server/discoveryAndPkService.ts';

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

const COMPRESSIBLE_RE =
  /^(?:application\/json|application\/javascript|text\/|image\/svg\+xml|application\/wasm)/i;
const BINARY_MEDIA_EXT_RE = /\.(?:mp4|webm|mov|m4v|webp|png|jpe?g|gif|avif|ico|woff2?)$/i;

function createGzipMiddleware() {
  return (req: Request, res: Response, next: NextFunction) => {
    const acceptEncoding = String(req.headers['accept-encoding'] || '');
    if (
      !acceptEncoding.includes('gzip') ||
      req.method === 'HEAD' ||
      Boolean(req.headers.range) ||
      req.path === '/api/paymongo/webhook' ||
      req.path === '/api/rankings/stream' ||
      BINARY_MEDIA_EXT_RE.test(req.path)
    ) {
      next();
      return;
    }

    const origWriteHead = res.writeHead.bind(res);
    const origWrite = res.write.bind(res);
    const origEnd = res.end.bind(res);

    let bypass = false;
    let mode: 'pending' | 'passthrough' | 'buffering' = 'pending';
    let bufferedBytes = 0;
    const chunks: Buffer[] = [];
    const MAX_BUFFER_BYTES = 2 * 1024 * 1024;
    let pendingStatusCode: number | null = null;
    let pendingStatusMessage: string | undefined;

    const flushUncompressed = () => {
      bypass = true;
      mode = 'passthrough';
      if (pendingStatusCode !== null && !res.headersSent) {
        const code = pendingStatusCode;
        const msg = pendingStatusMessage;
        pendingStatusCode = null;
        pendingStatusMessage = undefined;
        if (msg !== undefined) {
          origWriteHead(code, msg);
        } else {
          origWriteHead(code);
        }
      }
      for (const c of chunks) {
        origWrite(c);
      }
      chunks.length = 0;
    };

    const decideMode = (): boolean => {
      if (bypass) return false;
      if (mode !== 'pending') return mode === 'buffering';
      if (res.headersSent) {
        mode = 'passthrough';
        bypass = true;
        return false;
      }
      const existingEnc = res.getHeader('content-encoding');
      if (existingEnc) {
        mode = 'passthrough';
        bypass = true;
        return false;
      }
      const ctype = String(res.getHeader('content-type') ?? '');
      if (ctype && COMPRESSIBLE_RE.test(ctype)) {
        mode = 'buffering';
        return true;
      }
      mode = 'passthrough';
      bypass = true;
      return false;
    };

    res.writeHead = ((
      statusCode: number,
      reasonOrHeaders?: string | http.OutgoingHttpHeaders,
      maybeHeaders?: http.OutgoingHttpHeaders
    ) => {
      if (bypass) {
        if (typeof reasonOrHeaders === 'string') {
          return origWriteHead(statusCode, reasonOrHeaders, maybeHeaders);
        }
        return reasonOrHeaders !== undefined
          ? origWriteHead(statusCode, reasonOrHeaders)
          : origWriteHead(statusCode);
      }
      let hdrs: http.OutgoingHttpHeaders | undefined;
      if (typeof reasonOrHeaders === 'string') {
        pendingStatusMessage = reasonOrHeaders;
        hdrs = maybeHeaders;
      } else if (reasonOrHeaders && typeof reasonOrHeaders === 'object') {
        hdrs = reasonOrHeaders;
      }
      pendingStatusCode = statusCode;
      if (hdrs) {
        for (const [k, v] of Object.entries(hdrs)) {
          if (v !== undefined) res.setHeader(k, v);
        }
      }
      if (!decideMode()) {
        bypass = true;
        const code = pendingStatusCode;
        const msg = pendingStatusMessage;
        pendingStatusCode = null;
        pendingStatusMessage = undefined;
        return msg !== undefined ? origWriteHead(code, msg) : origWriteHead(code);
      }
      return res;
    }) as typeof res.writeHead;

    res.write = ((
      chunk: unknown,
      encodingOrCb?: BufferEncoding | ((error: Error | null | undefined) => void),
      cb?: (error: Error | null | undefined) => void
    ) => {
      if (bypass) {
        return origWrite(chunk as never, encodingOrCb as never, cb as never);
      }
      const encoding = typeof encodingOrCb === 'string' ? encodingOrCb : undefined;
      const callback = typeof encodingOrCb === 'function' ? encodingOrCb : cb;
      if (decideMode()) {
        const buf = Buffer.isBuffer(chunk)
          ? chunk
          : Buffer.from(String(chunk), encoding || 'utf8');
        bufferedBytes += buf.length;
        if (bufferedBytes > MAX_BUFFER_BYTES) {
          flushUncompressed();
          return origWrite(buf, callback as never);
        }
        chunks.push(buf);
        callback?.(null);
        return true;
      }
      flushUncompressed();
      return origWrite(chunk as never, encodingOrCb as never, cb as never);
    }) as typeof res.write;

    res.end = ((
      chunk?: unknown,
      encodingOrCb?: BufferEncoding | (() => void),
      cb?: () => void
    ) => {
      if (bypass) {
        return origEnd(chunk as never, encodingOrCb as never, cb as never);
      }
      const encoding = typeof encodingOrCb === 'string' ? encodingOrCb : undefined;
      const callback = typeof encodingOrCb === 'function' ? encodingOrCb : cb;

      if (decideMode()) {
        if (chunk !== undefined && chunk !== null && typeof chunk !== 'function') {
          const buf = Buffer.isBuffer(chunk)
            ? chunk
            : Buffer.from(String(chunk), encoding || 'utf8');
          bufferedBytes += buf.length;
          chunks.push(buf);
        }
        const total = Buffer.concat(chunks);
        chunks.length = 0;

        if (total.length < 1024 || res.headersSent) {
          flushUncompressed();
          return origEnd(total, callback);
        }

        zlib.gzip(total, (gzErr, compressed) => {
          bypass = true;
          if (gzErr || res.writableEnded || res.headersSent) {
            flushUncompressed();
            if (!res.writableEnded) {
              origEnd(total, callback);
            }
            return;
          }
          res.removeHeader('content-length');
          res.setHeader('Content-Encoding', 'gzip');
          res.setHeader('Vary', 'Accept-Encoding');
          if (pendingStatusCode !== null) {
            const code = pendingStatusCode;
            const msg = pendingStatusMessage;
            pendingStatusCode = null;
            pendingStatusMessage = undefined;
            if (msg !== undefined) origWriteHead(code, msg);
            else origWriteHead(code);
          }
          origEnd(compressed, callback);
        });
        return res;
      }

      flushUncompressed();
      return origEnd(chunk as never, encodingOrCb as never, cb as never);
    }) as typeof res.end;

    next();
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(createGzipMiddleware());
  const httpServer = http.createServer(app);

  // Raw body parser MUST precede express.json for cryptographic PayMongo webhook HMAC verification
  app.post(
    '/api/paymongo/webhook',
    express.raw({ type: 'application/json', limit: '256kb' }),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const rawBody = Buffer.isBuffer(req.body)
          ? req.body
          : Buffer.from(typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {}), 'utf8');
        const sigHeader = req.headers['paymongo-signature'];
        const signature = Array.isArray(sigHeader) ? sigHeader[0] : sigHeader;
        const result = await handlePaymongoWebhook(rawBody, signature);
        res.json(result);
      } catch (err) {
        next(err);
      }
    }
  );

  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, brand: 'HIRAYA', timestamp: Date.now() });
  });

  app.get('/api/integrations/status', (_req: Request, res: Response) => {
    res.json(getIntegrationsStatusPayload());
  });

  app.post('/api/cloudinary/sign', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const identity = await verifyBearerIdentity(req.headers.authorization);
      const signed = await createSignedCloudinaryPayload(identity, req.body ?? {});
      res.json(signed);
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/livekit/token', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const identity = await verifyBearerIdentity(req.headers.authorization);
      const result = await createLiveKitRoomToken(identity, req.body ?? {});
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/paymongo/packages', (_req: Request, res: Response) => {
    res.json({ packages: AUTHORITATIVE_DIAMOND_PACKAGES });
  });

  app.post('/api/paymongo/checkout', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const identity = await verifyBearerIdentity(req.headers.authorization);
      const result = await createPaymongoCheckoutSession(identity, req.body ?? {});
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/paymongo/verify', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const identity = await verifyBearerIdentity(req.headers.authorization);
      const result = await verifyPaymongoCheckoutReturn(identity, req.body ?? {});
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/moderation/analyze', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const identity = await verifyBearerIdentity(req.headers.authorization);
      const result = await analyzeContentForModeration(identity, req.body ?? {});
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/youtube/search', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const identity = await verifyBearerIdentity(req.headers.authorization);
      const rawQ = Array.isArray(req.query.q) ? req.query.q[0] : req.query.q;
      const result = await searchYouTubeVideosForMember(identity, rawQ);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  // -------------------------------------------------------------------------
  // Multi-Category Live Ranking Endpoints (Region Room, Popularity, Rich)
  // -------------------------------------------------------------------------
  app.get('/api/rankings/leaderboard', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const identity = await verifyBearerIdentity(req.headers.authorization);
      const result = await rankingEngine.getLeaderboard(identity, {
        category: Array.isArray(req.query.category) ? req.query.category[0] : req.query.category,
        period: Array.isArray(req.query.period) ? req.query.period[0] : req.query.period,
        roomId: Array.isArray(req.query.roomId) ? req.query.roomId[0] : req.query.roomId,
        regionId: Array.isArray(req.query.regionId) ? req.query.regionId[0] : req.query.regionId,
        limit: Array.isArray(req.query.limit) ? req.query.limit[0] : req.query.limit,
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/rankings/history', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const identity = await verifyBearerIdentity(req.headers.authorization);
      const result = await rankingEngine.getHistory(identity, {
        category: Array.isArray(req.query.category) ? req.query.category[0] : req.query.category,
        period: Array.isArray(req.query.period) ? req.query.period[0] : req.query.period,
        roomId: Array.isArray(req.query.roomId) ? req.query.roomId[0] : req.query.roomId,
        regionId: Array.isArray(req.query.regionId) ? req.query.regionId[0] : req.query.regionId,
        limit: Array.isArray(req.query.limit) ? req.query.limit[0] : req.query.limit,
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/rankings/rules', async (req: Request, res: Response, next: NextFunction) => {
    try {
      await verifyBearerIdentity(req.headers.authorization);
      res.json(rankingEngine.getRulesPayload());
    } catch (err) {
      next(err);
    }
  });

  app.put('/api/rankings/rules', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const identity = await verifyBearerIdentity(req.headers.authorization);
      const updated = await rankingEngine.updateRulesConfig(identity, req.body ?? {});
      res.json({ rules: updated });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/rankings/badges', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const identity = await verifyBearerIdentity(req.headers.authorization);
      const uids = Array.isArray(req.body?.uids) ? req.body.uids.map(String) : [identity.uid];
      const result = await rankingEngine.getBadgesForUsers(identity, uids);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/rankings/record-gift', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const identity = await verifyBearerIdentity(req.headers.authorization);
      const result = await rankingEngine.recordVerifiedGift(identity, req.body ?? {});
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/rankings/record-engagement', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const identity = await verifyBearerIdentity(req.headers.authorization);
      const result = await rankingEngine.recordEngagement(identity, req.body ?? {});
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/rankings/reverse-gift', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const identity = await verifyBearerIdentity(req.headers.authorization);
      const result = await rankingEngine.reverseGiftTransaction(identity, req.body ?? {});
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/rankings/adjust', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const identity = await verifyBearerIdentity(req.headers.authorization);
      const result = await rankingEngine.applyAdminScoreAdjustment(identity, req.body ?? {});
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/rankings/audit-logs', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const identity = await verifyBearerIdentity(req.headers.authorization);
      const rawLimit = Array.isArray(req.query.limit) ? req.query.limit[0] : req.query.limit;
      const limit = rawLimit ? Number(rawLimit) : 30;
      const result = await rankingEngine.getAuditLogs(identity, limit);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/rankings/stream', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const identity = await verifyBearerIdentity(req.headers.authorization);
      const category = parseRankingCategory(
        Array.isArray(req.query.category) ? req.query.category[0] : req.query.category
      );
      const period = parseRankingPeriod(
        Array.isArray(req.query.period) ? req.query.period[0] : req.query.period
      );
      const roomId = String(
        (Array.isArray(req.query.roomId) ? req.query.roomId[0] : req.query.roomId) || ''
      ).trim();
      const regionId = String(
        (Array.isArray(req.query.regionId) ? req.query.regionId[0] : req.query.regionId) || 'room'
      ).trim();

      const initialSnapshot = await rankingEngine.getLeaderboard(identity, {
        category,
        period,
        roomId,
        regionId,
        limit: 100,
      });

      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders?.();

      const writeEvent = (eventName: string, data: unknown) => {
        if (res.writableEnded) return;
        res.write(`event: ${eventName}\n`);
        res.write(`data: ${JSON.stringify(data)}\n\n`);
      };

      writeEvent('leaderboard_update', initialSnapshot);

      const unsubscribe = rankingEngine.registerSseSubscriber(
        identity.uid,
        { category, period, roomId, regionId },
        writeEvent
      );

      const heartbeat = setInterval(() => {
        if (!res.writableEnded) {
          res.write(`: heartbeat ${Date.now()}\n\n`);
        }
      }, 25_000);

      req.on('close', () => {
        clearInterval(heartbeat);
        unsubscribe();
        if (!res.writableEnded) {
          res.end();
        }
      });
    } catch (err) {
      next(err);
    }
  });

  // -------------------------------------------------------------------------
  // Atomic Economy, Daily Task & Real-Time Heat Score Endpoints
  // -------------------------------------------------------------------------
  app.post('/api/economy/send-gift', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const identity = await verifyBearerIdentity(req.headers.authorization);
      const result = await economyEngine.sendGiftAtomic(identity, req.body ?? {});
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/economy/claim-mission', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const identity = await verifyBearerIdentity(req.headers.authorization);
      const result = await economyEngine.claimMissionAtomic(identity, req.body ?? {});
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/economy/admin-adjust-wallet', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const identity = await verifyBearerIdentity(req.headers.authorization);
      const result = await economyEngine.adminAdjustWalletAtomic(identity, req.body ?? {});
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/economy/admin-process-withdrawal', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const identity = await verifyBearerIdentity(req.headers.authorization);
      const result = await economyEngine.adminProcessWithdrawalAtomic(identity, req.body ?? {});
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/rooms/heat-list', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const identity = await verifyBearerIdentity(req.headers.authorization);
      const rawLimit = Array.isArray(req.query.limit) ? req.query.limit[0] : req.query.limit;
      const result = await economyEngine.getLiveHeatList(
        identity,
        rawLimit ? Number(rawLimit) : 50
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/rooms/:roomId/daily-tasks', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const identity = await verifyBearerIdentity(req.headers.authorization);
      const roomId = Array.isArray(req.params.roomId) ? req.params.roomId[0] : req.params.roomId;
      const result = await economyEngine.getRoomDailyTaskState(identity, String(roomId || ''));
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/rooms/:roomId/hearts', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const identity = await verifyBearerIdentity(req.headers.authorization);
      const roomId = Array.isArray(req.params.roomId) ? req.params.roomId[0] : req.params.roomId;
      const result = await economyEngine.recordRoomHearts(
        identity,
        String(roomId || ''),
        req.body ?? {}
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/rooms/:roomId/heat-event', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const identity = await verifyBearerIdentity(req.headers.authorization);
      const roomId = Array.isArray(req.params.roomId) ? req.params.roomId[0] : req.params.roomId;
      const result = await economyEngine.recordHeatEvent(
        identity,
        String(roomId || ''),
        req.body ?? {}
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/rooms/:roomId/daily-tasks/claim', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const identity = await verifyBearerIdentity(req.headers.authorization);
      const roomId = Array.isArray(req.params.roomId) ? req.params.roomId[0] : req.params.roomId;
      const result = await economyEngine.claimRoomDailyTaskReward(
        identity,
        String(roomId || ''),
        req.body ?? {}
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/rooms/:roomId/heartbeat', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const identity = await verifyBearerIdentity(req.headers.authorization);
      const roomId = Array.isArray(req.params.roomId) ? req.params.roomId[0] : req.params.roomId;
      const result = await recordHostHeartbeat(identity, String(roomId || ''));
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/rooms/:roomId/end', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const bodyToken =
        typeof req.body?.idToken === 'string' && req.body.idToken.trim()
          ? `Bearer ${req.body.idToken.trim()}`
          : undefined;
      const identity = await verifyBearerIdentity(req.headers.authorization || bodyToken);
      const roomId = Array.isArray(req.params.roomId) ? req.params.roomId[0] : req.params.roomId;
      const result = await handleEndRoomRequest(identity, String(roomId || ''));
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/rooms/:roomId/kick', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const identity = await verifyBearerIdentity(req.headers.authorization);
      const roomId = Array.isArray(req.params.roomId) ? req.params.roomId[0] : req.params.roomId;
      const result = await handleKickFromRoomRequest(
        identity,
        String(roomId || ''),
        req.body ?? {}
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  // -------------------------------------------------------------------------
  // Backend-Driven Discovery Feed, Viewer Heartbeats, Top Supporters & PK
  // -------------------------------------------------------------------------
  const reverseGeocodeCache = new Map<
    string,
    {
      city: string;
      region: string;
      country: string;
      countryCode: string;
      cachedAtMs: number;
    }
  >();

  app.get('/api/location/reverse', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const identity = await verifyBearerIdentity(req.headers.authorization);
      const rawLat = Array.isArray(req.query.lat) ? req.query.lat[0] : req.query.lat;
      const rawLng = Array.isArray(req.query.lng) ? req.query.lng[0] : req.query.lng;
      const lat = Number(rawLat);
      const lng = Number(rawLng);
      if (
        !Number.isFinite(lat) ||
        !Number.isFinite(lng) ||
        lat < -90 ||
        lat > 90 ||
        lng < -180 ||
        lng > 180
      ) {
        res.status(400).json({ error: 'Valid lat and lng query parameters are required.' });
        return;
      }

      const cacheKey = `${lat.toFixed(2)},${lng.toFixed(2)}`;
      const cached = reverseGeocodeCache.get(cacheKey);
      if (cached && Date.now() - cached.cachedAtMs < 12 * 3_600_000) {
        discoveryAndPkEngine.updateMemberLocation(identity.uid, {
          city: cached.city,
          country: cached.country,
          lat,
          lng,
        });
        res.json({
          city: cached.city,
          region: cached.region,
          country: cached.country,
          countryCode: cached.countryCode,
          lat,
          lng,
        });
        return;
      }

      let city = '';
      let region = '';
      let country = 'Philippines';
      let countryCode = 'PH';

      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 4500);
        const geoRes = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(String(lat))}&lon=${encodeURIComponent(String(lng))}&zoom=10&addressdetails=1`,
          {
            headers: {
              Accept: 'application/json',
              'User-Agent': 'HIRAYA-App/1.0',
            },
            signal: controller.signal,
          }
        );
        clearTimeout(timeout);
        if (geoRes.ok) {
          const json = (await geoRes.json()) as {
            address?: Record<string, string | undefined>;
          };
          const addr = json.address ?? {};
          city = String(
            addr.city ||
              addr.town ||
              addr.municipality ||
              addr.suburb ||
              addr.city_district ||
              addr.state_district ||
              addr.province ||
              addr.state ||
              ''
          ).trim();
          region = String(addr.region || addr.state || '').trim();
          country = String(addr.country || 'Philippines').trim();
          countryCode = String(addr.country_code || 'PH').trim().toUpperCase();
        }
      } catch {
        // Fallback smoothly if Nominatim is temporarily unreachable
      }

      if (!city) {
        city = region || country || 'Manila';
      }

      reverseGeocodeCache.set(cacheKey, {
        city,
        region,
        country,
        countryCode,
        cachedAtMs: Date.now(),
      });

      discoveryAndPkEngine.updateMemberLocation(identity.uid, {
        city,
        country,
        lat,
        lng,
      });

      res.json({ city, region, country, countryCode, lat, lng });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/location/update', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const identity = await verifyBearerIdentity(req.headers.authorization);
      const city = typeof req.body?.city === 'string' ? req.body.city.trim().slice(0, 80) : '';
      const country =
        typeof req.body?.country === 'string' ? req.body.country.trim().slice(0, 80) : '';
      const lat = typeof req.body?.lat === 'number' ? req.body.lat : Number(req.body?.lat);
      const lng = typeof req.body?.lng === 'number' ? req.body.lng : Number(req.body?.lng);
      discoveryAndPkEngine.updateMemberLocation(identity.uid, {
        city: city || undefined,
        country: country || undefined,
        lat: Number.isFinite(lat) ? lat : undefined,
        lng: Number.isFinite(lng) ? lng : undefined,
      });
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/discovery/feed', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const identity = await verifyBearerIdentity(req.headers.authorization);
      const result = await discoveryAndPkEngine.getDiscoveryFeed(identity, {
        tab: Array.isArray(req.query.tab) ? req.query.tab[0] : req.query.tab,
        category: Array.isArray(req.query.category) ? req.query.category[0] : req.query.category,
        q: Array.isArray(req.query.q) ? req.query.q[0] : req.query.q,
        city: Array.isArray(req.query.city) ? req.query.city[0] : req.query.city,
        country: Array.isArray(req.query.country) ? req.query.country[0] : req.query.country,
        lat: Array.isArray(req.query.lat) ? req.query.lat[0] : req.query.lat,
        lng: Array.isArray(req.query.lng) ? req.query.lng[0] : req.query.lng,
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/rooms', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const identity = await verifyBearerIdentity(req.headers.authorization);
      const result = await discoveryAndPkEngine.createOrRegisterRoom(identity, req.body ?? {});
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/rooms/:roomId/viewer-heartbeat', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const identity = await verifyBearerIdentity(req.headers.authorization);
      const roomId = Array.isArray(req.params.roomId) ? req.params.roomId[0] : req.params.roomId;
      const result = await discoveryAndPkEngine.recordViewerHeartbeat(
        identity,
        String(roomId || '')
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/rooms/:roomId/viewer-leave', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const bodyToken =
        typeof req.body?.idToken === 'string' && req.body.idToken.trim()
          ? `Bearer ${req.body.idToken.trim()}`
          : undefined;
      const identity = await verifyBearerIdentity(req.headers.authorization || bodyToken);
      const roomId = Array.isArray(req.params.roomId) ? req.params.roomId[0] : req.params.roomId;
      const result = await discoveryAndPkEngine.removeViewer(identity, String(roomId || ''));
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/rooms/:roomId/top-supporters', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const identity = await verifyBearerIdentity(req.headers.authorization);
      const roomId = Array.isArray(req.params.roomId) ? req.params.roomId[0] : req.params.roomId;
      const result = await discoveryAndPkEngine.getRoomTopSupporters(
        identity,
        String(roomId || '')
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/pk/active', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const identity = await verifyBearerIdentity(req.headers.authorization);
      const roomId = Array.isArray(req.query.roomId) ? req.query.roomId[0] : req.query.roomId;
      const result = await discoveryAndPkEngine.getActivePkBattles(identity, roomId);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/pk/random-match', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const identity = await verifyBearerIdentity(req.headers.authorization);
      const roomId = typeof req.body?.roomId === 'string' ? req.body.roomId : '';
      const result = await discoveryAndPkEngine.requestRandomPkMatch(identity, roomId);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/pk/invite', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const identity = await verifyBearerIdentity(req.headers.authorization);
      const result = await discoveryAndPkEngine.createPkInvite(identity, req.body ?? {});
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/pk/:battleId/status', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const identity = await verifyBearerIdentity(req.headers.authorization);
      const battleId = Array.isArray(req.params.battleId)
        ? req.params.battleId[0]
        : req.params.battleId;
      const result = await discoveryAndPkEngine.updatePkStatus(
        identity,
        String(battleId || ''),
        req.body?.action
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/social/follow', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const identity = await verifyBearerIdentity(req.headers.authorization);
      const targetUid = typeof req.body?.targetUid === 'string' ? req.body.targetUid : '';
      const action = req.body?.action === 'unfollow' ? 'unfollow' : 'follow';
      const result = await discoveryAndPkEngine.recordFollowAction(identity, targetUid, action);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  // Central API error handler
  app.use('/api', (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof HttpError) {
      res.status(err.status).json({
        error: err.message,
        missingEnv: err.missingEnv,
      });
      return;
    }
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Internal server error',
    });
  });

  if (!IS_PROD) {
    app.use('/assets', (_req: Request, res: Response, next: NextFunction) => {
      res.setHeader('Cache-Control', 'public, max-age=86400');
      next();
    });
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: {
          server: httpServer,
        },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use((req, res, next) => {
      if (
        req.path === '/version.json' ||
        req.path === '/sw.js' ||
        req.path === '/manifest.webmanifest'
      ) {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      }
      next();
    });
    app.use(
      express.static(distDir, {
        maxAge: '1y',
        index: false,
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.wasm')) {
            res.setHeader('Content-Type', 'application/wasm');
          } else if (filePath.endsWith('.tflite') || filePath.endsWith('.task')) {
            res.setHeader('Content-Type', 'application/octet-stream');
          }
        },
      })
    );
    app.get('*', (req, res) => {
      if (
        req.path.startsWith('/mediapipe/') ||
        /\.(?:wasm|task|tflite|js|css|map|png|jpe?g|webp|svg|ico|woff2?)$/i.test(req.path)
      ) {
        res.status(404).end();
        return;
      }
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.setHeader('Cache-Control', 'no-cache');
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  rankingEngine.startBackgroundRolloverLoop();
  startHostHeartbeatWatchdog();

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`HIRAYA Platform Server listening on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start HIRAYA server:', err);
  process.exit(1);
});
