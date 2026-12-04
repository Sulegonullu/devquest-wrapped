// Zero-dependency static server for local development / simple hosting.
// Serves only whitelisted file types from this folder, with security headers on every response.
//   node server.js            (PORT env var, default 5173)
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)));

export const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "font-src 'self'",
  "img-src 'self' blob:",
  "connect-src 'none'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
  "require-trusted-types-for 'script'",
  "trusted-types 'none'",
].join('; ');

export const SECURITY_HEADERS = Object.freeze({
  'Content-Security-Policy': CSP,
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), hid=(), bluetooth=(), clipboard-read=(), display-capture=(), interest-cohort=(), browsing-topics=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
});

const TYPES = Object.freeze({
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.json': 'application/json; charset=utf-8',
});

// Only these top-level paths are public (tests, tools, server source are not served).
const PUBLIC = [/^\/index\.html$/, /^\/css\/[\w.-]+\.css$/, /^\/js\/[\w.-]+\.js$/, /^\/assets\/[\w/.-]+$/];

function send(res, status, body, type = 'text/plain; charset=utf-8') {
  res.writeHead(status, { ...SECURITY_HEADERS, 'Content-Type': type, 'Cache-Control': 'no-cache' });
  res.end(body);
}

export function resolveRequestPath(rawUrl) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(rawUrl, 'http://localhost').pathname);
  } catch {
    return null; // malformed encoding
  }
  if (pathname.includes('\0') || pathname.includes('\\')) return null;
  if (pathname === '/') pathname = '/index.html';
  if (pathname.split('/').some((seg) => seg === '..' || seg.startsWith('.') && seg.length > 0)) return null;
  if (!PUBLIC.some((re) => re.test(pathname))) return null;
  const file = normalize(join(ROOT, pathname));
  if (!file.startsWith(ROOT + sep)) return null;
  return file;
}

// The server only listens on loopback, so only loopback host names are valid. Anything else means a
// foreign domain was pointed at 127.0.0.1 (DNS rebinding) and is refused.
const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d{1,5})?$/i;
export function isAllowedHost(host) {
  return typeof host === 'string' && LOCAL_HOST.test(host);
}

export function createAppServer() {
  return createServer(async (req, res) => {
    try {
      if (!isAllowedHost(req.headers.host)) return send(res, 421, 'Misdirected Request'); // DNS rebinding
      if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Method Not Allowed');
      const file = resolveRequestPath(req.url ?? '/');
      if (!file) return send(res, 404, 'Not Found');
      const type = TYPES[extname(file).toLowerCase()];
      if (!type) return send(res, 404, 'Not Found');
      const info = await stat(file).catch(() => null);
      if (!info?.isFile()) return send(res, 404, 'Not Found');
      const body = await readFile(file);
      res.writeHead(200, { ...SECURITY_HEADERS, 'Content-Type': type, 'Content-Length': body.length, 'Cache-Control': 'no-cache' });
      res.end(req.method === 'HEAD' ? undefined : body);
    } catch {
      send(res, 500, 'Internal Server Error'); // never leak paths or stack traces
    }
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const port = Number(process.env.PORT) || 5173;
  createAppServer().listen(port, '127.0.0.1', () => {
    console.log(`DevQuest Wrapped → http://localhost:${port}`);
  });
}
