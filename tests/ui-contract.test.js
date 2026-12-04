// Static checks for the UI layer: every stylesheet is linked, motion can be reduced,
// hover effects are never required on touch screens, and the mobile viewport is set up correctly.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const html = read('index.html');
const cssFiles = readdirSync(new URL('../css/', import.meta.url)).filter((f) => f.endsWith('.css'));

test('every stylesheet in css/ is linked from index.html', () => {
  for (const f of cssFiles) assert.ok(html.includes(`href="css/${f}"`), f);
});

test('viewport allows zoom and supports safe areas', () => {
  const vp = /name="viewport" content="([^"]+)"/.exec(html)[1];
  assert.match(vp, /viewport-fit=cover/);
  assert.doesNotMatch(vp, /user-scalable=no|maximum-scale=1\b/);
  const css = cssFiles.map((f) => read(`css/${f}`)).join('\n');
  assert.match(css, /env\(safe-area-inset-bottom/);
  assert.match(css, /100dvh/);
  assert.match(css, /min-height: 100vh;/, '100vh fallback for browsers without dvh');
});

test('reduced motion is respected', () => {
  assert.match(read('css/style.css'), /@media \(prefers-reduced-motion: reduce\)/);
});

test(':hover styles only apply on devices that can hover', () => {
  for (const f of cssFiles) {
    const css = read(`css/${f}`);
    // strip the (hover: hover) blocks, then no :hover selector may remain
    const outside = css.replace(/@media \(hover: hover\)[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');
    assert.doesNotMatch(outside, /:hover/, `${f} has a :hover rule outside @media (hover: hover)`);
  }
});

test('the app shell routes the new flow and no longer has the old reveal route', () => {
  const app = read('js/app.js');
  for (const r of ["'#/select'", "'#/player'", "'#/developer'", "'#/result'"]) assert.ok(app.includes(r), r);
  assert.ok(!app.includes('#/reveal'), 'old reveal route removed');
  assert.ok(app.includes("role: 'radiogroup'"), 'selection and answers are radio groups');
});
