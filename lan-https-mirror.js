// A single shared HTTPS server (self-signed cert in ./certs) that an HTTPS
// web page -- the iPhone PWA, GitHub Pages -- can reach even though the
// PC's main dev/preview server only speaks plain HTTP (browsers block an
// HTTPS page from fetching plain HTTP at all: mixed content). Multiple
// features (sync, ask) each register their own path here instead of each
// opening their own HTTPS server, which would fight over the same port.
import fs from 'node:fs';
import https from 'node:https';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const routes = new Map();
let server = null

export function registerHttpsRoute(pathname, handler) {
  routes.set(pathname, handler)
}

export function ensureHttpsMirrorStarted(port = 8443) {
  if (server) return
  const keyPath = path.join(__dirname, 'certs', 'sync-key.pem');
  const certPath = path.join(__dirname, 'certs', 'sync-cert.pem');
  if (!fs.existsSync(keyPath) || !fs.existsSync(certPath)) {
    console.warn('[lan-https] certs/sync-{key,cert}.pem not found -- HTTPS mirror not started (iPhone/web sync & ask need this).');
    return;
  }
  server = https.createServer(
    { key: fs.readFileSync(keyPath), cert: fs.readFileSync(certPath) },
    (req, res) => {
      const url = new URL(req.url || '/', 'https://x');
      const handler = routes.get(url.pathname)
      if (handler) return handler(req, res);
      if (url.pathname === '/') { res.end('ok'); return }
      res.statusCode = 404;
      res.end();
    }
  );
  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.warn(`[lan-https] port ${port} already in use (likely another running dev/preview server) -- mirror not started here, the other one is still serving it.`);
    } else {
      console.warn(`[lan-https] failed to start: ${err.message}`);
    }
  });
  server.listen(port, () => {
    console.log(`[lan-https] mirror for iPhone/web sync & ask listening on https://0.0.0.0:${port} (visit once in Safari to trust the certificate)`);
  });
}
