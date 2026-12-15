import { createServer, request } from 'node:http';
import { createReadStream, existsSync } from 'node:fs';
import { realpath, stat } from 'node:fs/promises';
import { dirname, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { pipeline } from 'node:stream';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../www');
const port = Number(process.env.SIMOBILE_PREVIEW_PORT || 8103);
const backend = new URL(process.env.SIMOBILE_PREVIEW_API || 'http://127.0.0.1:8080');
const username = 'simobile';
const password = process.env.SIMOBILE_PREVIEW_PASSWORD || randomBytes(18).toString('base64url');
if (!Number.isInteger(port) || port < 1 || port > 65535 || password.length < 16) {
  throw new Error('Port preview tidak valid atau password kurang dari 16 karakter.');
}
if (backend.protocol !== 'http:' || !['127.0.0.1', 'localhost', '[::1]'].includes(backend.hostname)
  || backend.pathname !== '/' || backend.search || backend.hash || backend.username || backend.password) {
  throw new Error('Backend preview harus berupa origin HTTP lokal, contoh http://127.0.0.1:8080.');
}
if (!existsSync(resolve(root, 'index.html'))) {
  throw new Error('Build PWA belum ada. Jalankan npm run build terlebih dahulu.');
}
const expected = Buffer.from(`${username}:${password}`);
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif',
  '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2',
};
function authenticated(req) {
  const encoded = /^Basic ([A-Za-z0-9+/=]+)$/i.exec(req.headers.authorization || '')?.[1];
  if (!encoded) return false;
  const supplied = Buffer.from(encoded, 'base64');
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}
function fail(res, status, message) {
  if (res.headersSent) { res.destroy(); return; }
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify({ message }));
}
const server = createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (!authenticated(req)) {
    res.setHeader('WWW-Authenticate', 'Basic realm="SIMOBILE preview", charset="UTF-8"');
    fail(res, 401, 'Masuk dengan username dan password preview dari terminal.');
    return;
  }
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (pathname.includes('\\') || pathname.includes('\0')
      || pathname.split('/').some(segment => segment === '..' || segment.startsWith('.'))) {
      fail(res, 403, 'Path tidak diizinkan.'); return;
    }
    if (pathname.startsWith('/api/') || pathname.startsWith('/uploads/')) {
      const headers = { ...req.headers, host: backend.host };
      delete headers.authorization;
      delete headers['proxy-authorization'];
      delete headers.connection;
      const upstream = request({
        hostname: backend.hostname.replace(/^\[|\]$/g, ''), port: backend.port || 80,
        path: req.url, method: req.method, headers,
      }, response => {
        const forwarded = { ...response.headers, 'cache-control': 'no-store' };
        delete forwarded.connection;
        res.writeHead(response.statusCode || 502, forwarded);
        pipeline(response, res, () => {});
      });
      upstream.setTimeout(30000, () => upstream.destroy(new Error('Backend timeout')));
      upstream.on('error', () => fail(res, 502, 'API lokal belum dapat diakses. Periksa backend port 8080.'));
      req.on('aborted', () => upstream.destroy());
      res.on('close', () => { if (!res.writableFinished) upstream.destroy(); });
      pipeline(req, upstream, () => {});
      return;
    }
    if (!['GET', 'HEAD'].includes(req.method)) {
      res.setHeader('Allow', 'GET, HEAD'); fail(res, 405, 'Metode tidak diizinkan.'); return;
    }
    let file = resolve(root, `.${pathname}`);
    if (file !== root && !file.startsWith(root + sep)) {
      fail(res, 403, 'Path tidak diizinkan.'); return;
    }
    let info = await stat(file).catch(error => {
      if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return undefined;
      throw error;
    });
    if (!info?.isFile()) {
      // Client-side routes use index.html; missing JS/images must remain 404.
      if (extname(pathname) || !req.headers.accept?.includes('text/html')) {
        fail(res, 404, 'Berkas tidak ditemukan.'); return;
      }
      file = resolve(root, 'index.html'); info = await stat(file);
    }
    const resolved = await realpath(file);
    if (!resolved.startsWith(root + sep)) {
      fail(res, 403, 'Path tidak diizinkan.'); return;
    }
    res.setHeader('Content-Type', types[extname(file)] || 'application/octet-stream');
    res.setHeader('Content-Length', info.size);
    if (req.method === 'HEAD') res.end();
    else pipeline(createReadStream(file), res, () => {});
  } catch (error) {
    fail(res, error instanceof URIError ? 400 : 500, 'Request preview tidak dapat diproses.');
  }
});
server.on('error', error => {
  console.error(error.code === 'EADDRINUSE'
    ? `Port ${port} sedang dipakai. Pilih SIMOBILE_PREVIEW_PORT yang lain.`
    : error.message);
  process.exitCode = 1;
});
server.listen(port, '127.0.0.1', () => {
  console.log(`Preview build produksi: http://127.0.0.1:${port}`);
  console.log(`API dan foto: ${backend.origin}`);
  console.log(`Username: ${username}`);
  if (!process.env.SIMOBILE_PREVIEW_PASSWORD) console.log(`Password sementara: ${password}`);
  console.log('Frontend, API, foto, dan aset PWA memerlukan login yang sama.');
});
