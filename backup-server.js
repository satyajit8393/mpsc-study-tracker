// Backup storage for the app, served by the Vite dev / preview server (Start .bat).
// The app builds each backup .zip in the browser (its data lives in browser storage) and sends it here;
// this saves it in a folder OUTSIDE the app folder, so deleting or reinstalling the app never deletes backups.
//
//   GET  /api/backups?page=1&size=15   paged list  { items, total, page, size, folder, last }
//   POST /api/backups?label=daily|manual|before-restore&device=pc   body = zip bytes
//   GET  /api/backups/<name>           download one backup
import fs from 'node:fs';
import path from 'node:path';

const KEEP_DAYS = 60;
const MAX_BYTES = 200 * 1024 * 1024;

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const stamp = () => new Date().toTimeString().slice(0, 8).replace(/:/g, '');
const isLoopback = (a = '') => a === '127.0.0.1' || a === '::1' || a === '::ffff:127.0.0.1';

/**
 * @param {{ prefix: string, dir: string, allowLan?: boolean }} o
 *   prefix: file name start, e.g. "finance-backup"; dir: backup folder;
 *   allowLan: also accept requests from other devices on the Wi-Fi (e.g. the phone app). Off = this PC only.
 */
export function backupPlugin({ prefix, dir, allowLan = false }) {
  const fileRe = new RegExp(`^${prefix}-[\\w-]+\\.zip$`);
  const list = () =>
    fs.existsSync(dir)
      ? fs.readdirSync(dir)
          .filter((f) => fileRe.test(f))
          .map((f) => {
            const s = fs.statSync(path.join(dir, f));
            return { name: f, size: s.size, modified: s.mtime.toISOString() };
          })
          .sort((a, b) => b.modified.localeCompare(a.modified))
      : [];
  const prune = () => {
    const cutoff = Date.now() - KEEP_DAYS * 864e5;
    for (const f of fs.readdirSync(dir)) {
      if (!fileRe.test(f)) continue;
      const p = path.join(dir, f);
      if (fs.statSync(p).mtimeMs < cutoff) fs.unlinkSync(p);
    }
  };
  const json = (res, code, body) => {
    res.statusCode = code;
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'no-store');
    res.end(JSON.stringify(body));
  };

  const handler = (req, res, next) => {
    if (allowLan) {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    } else if (!isLoopback(req.socket.remoteAddress)) {
      return json(res, 403, { error: 'Backups can only be used from this computer.' });
    }
    if (req.method === 'OPTIONS') return res.end();
    const url = new URL(req.url || '/', 'http://x');
    const name = decodeURIComponent(url.pathname.replace(/^\/+/, ''));
    try {
      if (req.method === 'GET' && !name) {
        const all = list();
        const size = Math.min(100, Math.max(1, Number(url.searchParams.get('size')) || 15));
        const page = Math.max(1, Number(url.searchParams.get('page')) || 1);
        return json(res, 200, { items: all.slice((page - 1) * size, page * size), total: all.length, page, size, folder: dir, last: all[0] ?? null });
      }
      if (req.method === 'GET') {
        if (!fileRe.test(name) || !fs.existsSync(path.join(dir, name))) return json(res, 404, { error: 'Backup not found' });
        const p = path.join(dir, name);
        res.setHeader('Content-Type', 'application/zip');
        res.setHeader('Content-Length', fs.statSync(p).size);
        res.setHeader('Content-Disposition', `attachment; filename="${name}"`);
        return fs.createReadStream(p).pipe(res);
      }
      if (req.method === 'POST' && !name) {
        const label = (url.searchParams.get('label') || 'manual').replace(/[^\w-]/g, '').slice(0, 30) || 'manual';
        const device = (url.searchParams.get('device') || '').replace(/[^\w-]/g, '').slice(0, 20);
        const dev = device ? `-${device}` : '';
        const file = label === 'daily' ? `${prefix}-${today()}${dev}.zip` : `${prefix}-${today()}-${stamp()}${dev}-${label}.zip`;
        const full = path.join(dir, file);
        // One automatic backup per day (per device)
        if (label === 'daily' && fs.existsSync(full)) {
          req.resume();
          return json(res, 200, { name: file, existed: true });
        }
        const chunks = [];
        let total = 0;
        req.on('data', (c) => {
          total += c.length;
          if (total > MAX_BYTES) req.destroy();
          else chunks.push(c);
        });
        req.on('end', () => {
          try {
            const buf = Buffer.concat(chunks);
            if (buf.length < 4 || buf.readUInt32LE(0) !== 0x04034b50) return json(res, 400, { error: 'Not a backup zip' });
            fs.mkdirSync(dir, { recursive: true });
            fs.writeFileSync(full, buf);
            prune();
            json(res, 200, { name: file, size: buf.length, folder: dir });
          } catch (e) {
            json(res, 500, { error: String(e?.message || e) });
          }
        });
        return;
      }
      next();
    } catch (e) {
      json(res, 500, { error: String(e?.message || e) });
    }
  };

  return {
    name: 'app-backups',
    configureServer(server) {
      server.middlewares.use('/api/backups', handler);
    },
    configurePreviewServer(server) {
      server.middlewares.use('/api/backups', handler);
    },
  };
}
