import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  const buildId = String(Date.now());

  return {
    define: {
      __TNO_BUILD_ID__: JSON.stringify(buildId),
    },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'favicon.ico',
          'apple-touch-icon.png',
          'icon.svg',
          'offline.html',
        ],
        manifest: {
          id: '/',
          name: 'HIRAYA — Live · Connect · Shine',
          short_name: 'HIRAYA',
          description:
            'HIRAYA — Premium Filipino Social & Livestreaming Platform featuring Live Streams, Multi-guest LIVE, 12-Seat Voice Rooms, Video Rooms, Messages, Community Feed, and Diamond Wallet.',
          theme_color: '#070312',
          background_color: '#070312',
          display: 'standalone',
          orientation: 'portrait-primary',
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          skipWaiting: true,
          clientsClaim: true,
          cleanupOutdatedCaches: true,
          globPatterns: [
            '**/*.{js,css,html,ico,svg,woff,woff2}',
            'pwa-*.png',
            'apple-touch-icon.png',
            'assets/optimized/*.webp',
          ],
          globIgnores: ['mediapipe/**'],
          maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [
            /^\/api\//,
            /^\/__/,
            /^\/mediapipe\//,
            /\.(?:wasm|task|tflite)$/i,
            /^\/offline\.html$/,
            /^\/version\.json$/,
          ],
          runtimeCaching: [
            {
              urlPattern: /\/version\.json/i,
              handler: 'NetworkOnly',
            },
            {
              urlPattern: /\/assets\/.*\.(?:webp|png|jpe?g|svg)$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'hiraya-media-cache',
                expiration: {
                  maxEntries: 40,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: false,
        },
      }),
      {
        name: 'ensure-mediapipe-wasm-assets',
        buildStart() {
          const srcDir = path.resolve(
            import.meta.dirname,
            'node_modules/@mediapipe/tasks-vision/wasm'
          );
          const destDir = path.resolve(import.meta.dirname, 'public/mediapipe/wasm');
          if (!fs.existsSync(srcDir)) {
            return;
          }
          fs.mkdirSync(destDir, { recursive: true });
          for (const file of fs.readdirSync(srcDir)) {
            const srcFile = path.join(srcDir, file);
            const destFile = path.join(destDir, file);
            if (
              fs.statSync(srcFile).isFile() &&
              (!fs.existsSync(destFile) ||
                fs.statSync(destFile).size !== fs.statSync(srcFile).size)
            ) {
              fs.copyFileSync(srcFile, destFile);
            }
          }
        },
        configureServer(server) {
          server.middlewares.use((req, res, next) => {
            const cleanUrl = req.url ? req.url.split('?')[0] : '';
            if (cleanUrl.endsWith('.wasm')) {
              res.setHeader('Content-Type', 'application/wasm');
            } else if (cleanUrl.endsWith('.tflite') || cleanUrl.endsWith('.task')) {
              res.setHeader('Content-Type', 'application/octet-stream');
            }
            next();
          });
        },
      },
      {
        name: 'serve-project-zip-in-dev',
        configureServer(server) {
          server.middlewares.use('/version.json', (_req, res) => {
            res.setHeader('Content-Type', 'application/json');
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
            res.end(JSON.stringify({ buildId }));
          });
          const serveZip = (route: string, filename: string) => {
            server.middlewares.use(route, (_req, res, next) => {
              const zipPath = path.resolve(import.meta.dirname, filename);
              if (!fs.existsSync(zipPath)) {
                next();
                return;
              }
              const stat = fs.statSync(zipPath);
              res.setHeader('Content-Type', 'application/zip');
              res.setHeader('Content-Length', stat.size);
              res.setHeader(
                'Content-Disposition',
                `attachment; filename="${filename}"`
              );
              fs.createReadStream(zipPath).pipe(res);
            });
          };
          serveZip('/tno-project-with-dist.zip', 'tno-project-with-dist.zip');
          serveZip('/tno-dist-cloudflare.zip', 'tno-dist-cloudflare.zip');
        },
      },
      {
        name: 'write-build-version-manifest',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          if (fs.existsSync(distDir)) {
            fs.writeFileSync(
              path.resolve(distDir, 'version.json'),
              JSON.stringify({ buildId })
            );
          }
        },
      },
    ],
    build: {
      outDir: 'dist',
      emptyOutDir: true,
      rolldownOptions: {
        output: {
          manualChunks(id: string) {
            if (id.includes('node_modules/react') || id.includes('node_modules/react-dom')) {
              return 'vendor-react';
            }
            if (id.includes('node_modules/lucide-react')) {
              return 'vendor-icons';
            }
            if (id.includes('node_modules/firebase') || id.includes('node_modules/@firebase')) {
              return 'vendor-firebase';
            }
            if (id.includes('node_modules/livekit-client')) {
              return 'vendor-livekit';
            }
            if (id.includes('node_modules/three')) {
              return 'vendor-three';
            }
            if (id.includes('node_modules/@mediapipe')) {
              return 'vendor-mediapipe';
            }
          },
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    optimizeDeps: {
      include: [
        'react',
        'react-dom',
        'react-dom/client',
        'lucide-react',
        'livekit-client',
        'three',
        '@mediapipe/tasks-vision',
        'firebase/app',
        'firebase/auth',
        'firebase/firestore',
        'firebase/database',
        'firebase/storage',
      ],
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true,
      hmr: false,
      watch: null,
    },
  };
});
