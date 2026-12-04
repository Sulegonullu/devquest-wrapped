// Static security checks on the source + HTTP checks against the real dev server.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { request } from 'node:http';
import { createAppServer, CSP, SECURITY_HEADERS } from '../server.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');
const jsFiles = readdirSync(join(root, 'js')).filter((f) => f.endsWith('.js'));

test('no dangerous DOM / code-eval sinks in app code', () => {
  const banned = [/\.innerHTML\b/, /\.outerHTML\b/, /insertAdjacentHTML/, /document\.write/, /\beval\s*\(/, /new\s+Function\s*\(/,
    /setTimeout\s*\(\s*['"`]/, /setInterval\s*\(\s*['"`]/, /\.setAttribute\(\s*['"]on/, /localStorage/];
  for (const f of jsFiles) {
    const src = read(`js/${f}`);
    for (const re of banned) assert.doesNotMatch(src, re, `${f} uses ${re}`);
  }
});

test('no network calls, secrets or third-party URLs in the client', () => {
  for (const f of jsFiles) {
    const src = read(`js/${f}`);
    assert.doesNotMatch(src, /\bfetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource/, `${f} makes network calls`);
    assert.doesNotMatch(src, /https?:\/\//, `${f} references an external URL`);
    assert.doesNotMatch(src, /api[_-]?key|secret|token|password/i, `${f} mentions secrets`);
  }
  for (const f of ['index.html', 'css/style.css', 'css/landing.css', 'css/select.css', 'css/quiz.css', 'css/result.css']) {
    assert.doesNotMatch(read(f).replace(/http:\/\/www\.w3\.org\/2000\/svg/g, ''), /https?:\/\//, `${f} loads an external resource`);
  }
});

test('index.html has a strict CSP and no inline script/style', () => {
  const html = read('index.html');
  const meta = /http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(html)[1];
  for (const d of ["default-src 'self'", "script-src 'self'", "object-src 'none'", "require-trusted-types-for 'script'"]) assert.ok(meta.includes(d), d);
  assert.doesNotMatch(meta, /unsafe-inline|unsafe-eval|\*/);
  assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)[^>]*>/, 'inline script');
  assert.doesNotMatch(html, /<style|style="/, 'inline style');
  assert.doesNotMatch(html, /\son\w+=/, 'inline event handler');
});

test('_headers (static hosting) matches the server CSP', () => {
  const headers = read('_headers');
  assert.ok(headers.includes(`Content-Security-Policy: ${CSP}`));
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) assert.ok(headers.includes(`${k}: ${v}`), k);
});

test('package.json has no runtime dependencies', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.dependencies, undefined);
  assert.equal(pkg.devDependencies, undefined);
});

// ---------- HTTP ----------
let server;
let port;
before(async () => {
  server = createAppServer();
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  port = server.address().port;
});
after(() => server.close());

function get(path, method = 'GET') {
  return new Promise((resolve, reject) => {
    // raw path, so traversal attempts reach the server unnormalised
    const req = request({ host: '127.0.0.1', port, path, method }, (res) => {
      let body = '';
      res.on('data', (c) => { body += c; });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
    });
    req.on('error', reject);
    req.end();
  });
}

test('pages are served with security headers', async () => {
  for (const path of ['/', '/index.html', '/js/app.js', '/css/style.css', '/assets/fonts/vt323-latin.woff2']) {
    const r = await get(path);
    assert.equal(r.status, 200, path);
    assert.equal(r.headers['content-security-policy'], CSP);
    assert.equal(r.headers['x-content-type-options'], 'nosniff');
    assert.equal(r.headers['x-frame-options'], 'DENY');
    assert.equal(r.headers['referrer-policy'], 'no-referrer');
  }
  assert.match((await get('/js/app.js')).headers['content-type'], /text\/javascript/);
});

test('malformed URLs, traversal and private files return 404 without details', async () => {
  const bad = [
    '/../package.json', '/%2e%2e/%2e%2e/windows/win.ini', '/js/..%2fserver.js', '/..\\server.js', '/js/%5c..%5cserver.js',
    '/server.js', '/package.json', '/tests/security.test.js', '/tools/preview-sprites.js', '/_headers', '/.git/config',
    '/js/app.js%00.png', '/%E0%A4%A', '/assets/../server.js', '/nope', '/js/../../server.js', '/css/..%2f..%2fpackage.json', '/README.md',
  ];
  for (const path of bad) {
    const r = await get(path);
    assert.equal(r.status, 404, `${path} -> ${r.status}`);
    assert.equal(r.body, 'Not Found');
    assert.equal(r.headers['content-security-policy'], CSP);
  }
});

test('only GET/HEAD are allowed', async () => {
  for (const m of ['POST', 'PUT', 'DELETE']) assert.equal((await get('/', m)).status, 405);
  assert.equal((await get('/', 'HEAD')).status, 200);
});

test('CSP is minimal and identical everywhere (meta = server minus header-only directives)', () => {
  const meta = /http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(read('index.html'))[1];
  const headerOnly = (d) => d.startsWith('frame-ancestors');
  assert.equal(meta, CSP.split('; ').filter((d) => !headerOnly(d)).join('; '));
  const directives = Object.fromEntries(CSP.split('; ').map((d) => [d.split(' ')[0], d.split(' ').slice(1).join(' ')]));
  // blob: is only for showing the locally generated card PNG in the save-image dialog
  assert.equal(directives['img-src'], "'self' blob:");
  assert.equal(directives['connect-src'], "'none'", 'the app must not be able to make network requests');
  assert.doesNotMatch(CSP, /data:|unsafe-|\*/);
  for (const [name, value] of Object.entries(directives)) {
    if (name !== 'img-src') assert.doesNotMatch(value, /blob:/, `${name} must not allow blob:`);
  }
});

test('_headers enables HSTS for at least one year', () => {
  const m = /Strict-Transport-Security: max-age=(\d+)/.exec(read('_headers'));
  assert.ok(m, 'HSTS missing');
  assert.ok(Number(m[1]) >= 31536000);
});

// ---------- hardening added after the redesign security pass ----------
import { isAllowedHost } from '../server.js';
import { sanitizeName } from '../js/sanitize.js';

function rawGet(path, headers) {
  return new Promise((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port, path, headers }, (res) => {
      res.resume();
      res.on('end', () => resolve(res.statusCode));
    });
    req.on('error', reject);
    req.end();
  });
}

test('foreign Host headers are refused (DNS rebinding)', async () => {
  for (const host of ['evil.example', 'evil.example:5173', 'localhost.evil.example', '127.0.0.1.nip.io']) {
    assert.equal(await rawGet('/', { Host: host }), 421, host);
  }
  assert.equal(await rawGet('/', { Host: `localhost:${port}` }), 200);
  assert.equal(await rawGet('/', { Host: `127.0.0.1:${port}` }), 200);
  assert.equal(isAllowedHost('[::1]:5173'), true);
  assert.equal(isAllowedHost(undefined), false);
  assert.equal(isAllowedHost(''), false);
});

test('Windows-specific and oversized paths are rejected', async () => {
  for (const p of ['/js/app.js::$DATA', '/js/app.js.', '/JS/APP.JS', '/js/CON.js', '/assets/NUL', '/assets/con',
    '/assets/fonts/OFL.txt', '/assets/fonts/', '/js/app.js/', `/${'a'.repeat(8000)}`]) {
    assert.equal((await get(p)).status, 404, p.slice(0, 40));
  }
});

test('Permissions-Policy denies powerful features, clipboard read included', () => {
  const pp = SECURITY_HEADERS['Permissions-Policy'];
  for (const f of ['camera', 'microphone', 'geolocation', 'payment', 'usb', 'serial', 'hid', 'bluetooth', 'clipboard-read', 'display-capture']) {
    assert.ok(pp.includes(`${f}=()`), f);
  }
});

test('app refuses to render inside a frame (clickjacking on hosts without _headers)', () => {
  const app = read('js/app.js');
  assert.match(app, /window\.top !== window\.self/);
  assert.match(app, /if \(framed\) \{[\s\S]*?\} else \{\s*window\.addEventListener\('hashchange', route\);\s*route\(\);/);
});

test('name sanitiser strips markup, bidi/zero-width controls, combining marks and emoji', () => {
  const cases = {
    '<script>alert(1)</script>': /^[\p{L}\p{N} _.-]*$/u,
    'abc‮evil‬': /^abcevil$/,
    '​‍gizli': /^gizli$/,
    'Z͓͑͒algo': /^Zalgo$/,
    '\u0000\u001b[31mred': /^31mred$/,
    '😀😀': /^$/,
  };
  for (const [input, re] of Object.entries(cases)) assert.match(sanitizeName(input), re, JSON.stringify(input));
});
