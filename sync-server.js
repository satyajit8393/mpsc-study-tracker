// Progress-sync endpoint for the Vite dev/preview server, plus a standalone
// HTTPS mirror of just this one endpoint (self-signed cert in ./certs) --
// see src/pcServer.js for why the mirror exists: the iPhone PWA runs on an
// HTTPS origin and can't reach a plain-HTTP server at all (mixed content).
//
//   GET  /api/sync   current merged progress, { [key]: value } (SYNC_KEYS)
//   POST /api/sync   body = this device's { [key]: value } -- merged into the
//                     stored state, response = the full merged result
import fs from 'node:fs';
import https from 'node:https';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mergeState } from './src/sync-merge.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const isLoopback = (a = '') => a === '127.0.0.1' || a === '::1' || a === '::ffff:127.0.0.1';

/** @param {{ file: string, allowLan?: boolean, httpsPort?: number }} o */
export function syncPlugin({ file, allowLan = false, httpsPort = 8443 } = {}) {
  const read = () => {
    try { return JSON.parse(fs.readFileSync(file, 'utf-8')) } catch { return {} }
  };
  const write = (state) => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(state));
  };

  const handler = (req, res) => {
    if (allowLan) {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    } else if (!isLoopback(req.socket.remoteAddress)) {
      res.statusCode = 403;
      res.end(JSON.stringify({ error: 'Sync can only be used from this computer.' }));
      return;
    }
    if (req.method === 'OPTIONS') return res.end();
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'no-store');

    if (req.method === 'GET') {
      res.end(JSON.stringify(read()));
      return;
    }
    if (req.method === 'POST') {
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', () => {
        try {
          const incoming = JSON.parse(Buffer.concat(chunks).toString('utf-8') || '{}');
          const merged = mergeState(read(), incoming);
          write(merged);
          res.end(JSON.stringify(merged));
        } catch (e) {
          res.statusCode = 400;
          res.end(JSON.stringify({ error: String(e?.message || e) }));
        }
      });
      return;
    }
    res.statusCode = 405;
    res.end(JSON.stringify({ error: 'Method not allowed' }));
  };

  let httpsStarted = false;
  const startHttpsMirror = () => {
    if (httpsStarted) return;
    httpsStarted = true;
    const keyPath = path.join(__dirname, 'certs', 'sync-key.pem');
    const certPath = path.join(__dirname, 'certs', 'sync-cert.pem');
    if (!fs.existsSync(keyPath) || !fs.existsSync(certPath)) {
      console.warn('[sync] certs/sync-{key,cert}.pem not found -- HTTPS sync mirror not started (iPhone sync needs this).');
      return;
    }
    const server = https.createServer(
      { key: fs.readFileSync(keyPath), cert: fs.readFileSync(certPath) },
      (req, res) => {
        const url = new URL(req.url || '/', 'https://x');
        if (url.pathname === '/api/sync' || url.pathname === '/') return handler(req, res);
        res.statusCode = 404;
        res.end();
      }
    );
    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        console.warn(`[sync] port ${httpsPort} already in use (likely another running dev/preview server) -- HTTPS sync mirror not started here, the other one is still serving it.`);
      } else {
        console.warn(`[sync] HTTPS sync mirror failed to start: ${err.message}`);
      }
    });
    server.listen(httpsPort, () => {
      console.log(`[sync] HTTPS mirror for iPhone/web sync listening on https://0.0.0.0:${httpsPort} (visit once in Safari to trust the certificate)`);
    });
  };

  return {
    name: 'app-sync',
    configureServer(server) {
      server.middlewares.use('/api/sync', handler);
      startHttpsMirror();
    },
    configurePreviewServer(server) {
      server.middlewares.use('/api/sync', handler);
      startHttpsMirror();
    },
  };
}
