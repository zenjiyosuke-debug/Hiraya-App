import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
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

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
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

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`HIRAYA Platform Server listening on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start HIRAYA server:', err);
  process.exit(1);
});
