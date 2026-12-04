// The deploy output must contain exactly what the browser needs — nothing from the server, tests or tools.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from '../tools/build.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = mkdtempSync(join(tmpdir(), 'dqw-build-'));
after(() => rmSync(out, { recursive: true, force: true }));
const files = build(out);

test('build publishes the site and its security headers', () => {
  for (const f of ['index.html', '_headers', 'js/app.js', 'js/flow.js', 'css/style.css', 'css/select.css',
    'assets/logo/favicon.svg', 'assets/fonts/press-start-2p-latin.woff2', 'assets/fonts/OFL-vt323.txt']) {
    assert.ok(files.includes(f), f);
  }
  assert.equal(readFileSync(join(out, '_headers'), 'utf8'), readFileSync(join(root, '_headers'), 'utf8'));
});

test('build never publishes server code, tests, tools, docs, git data or dotfiles', () => {
  for (const f of files) {
    assert.doesNotMatch(f, /^(server\.js|package\.json|README|tests\/|tools\/|\.|.*\/\.)/, f);
    assert.match(f, /^(index\.html|_headers|css\/[\w-]+\.css|js\/[\w-]+\.js|assets\/(fonts\/[\w.-]+\.(woff2|txt)|logo\/[\w.-]+\.svg))$/, f);
  }
});

test('every file the page references is in the build', () => {
  const refs = [
    ...readFileSync(join(out, 'index.html'), 'utf8').matchAll(/(?:href|src)="([^"#]+)"/g),
  ].map((m) => m[1]);
  for (const f of files.filter((x) => x.endsWith('.css'))) {
    for (const m of readFileSync(join(out, f), 'utf8').matchAll(/url\('\.\.\/([^']+)'\)/g)) refs.push(m[1]);
  }
  for (const f of files.filter((x) => x.endsWith('.js'))) {
    for (const m of readFileSync(join(out, f), 'utf8').matchAll(/from '\.\/([\w-]+\.js)'/g)) refs.push(`js/${m[1]}`);
  }
  for (const r of refs) assert.ok(files.includes(r), `missing in dist: ${r}`);
});

test('build refuses to wipe the project root', () => {
  assert.throws(() => build(root), /project root/);
  assert.throws(() => build(resolve(root, '..')), /project root/);
});
