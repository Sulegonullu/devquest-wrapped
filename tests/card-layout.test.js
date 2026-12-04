// Layout checks with a pessimistic text-width estimate (the in-browser check uses real fonts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layoutCard, findOverlaps, fitText, wrapLines, CARD_WIDTH, CARD_HEIGHT } from '../js/card.js';
import { PLAYER_PERSONALITIES, DEVELOPER_PERSONALITIES } from '../js/personalities.js';

// Press Start 2P glyphs are 1em wide; other fonts are narrower. Use a generous estimate.
const measure = (text, font) => {
  const size = Number(/(\d+)px/.exec(font)[1]);
  const factor = font.includes('Press Start') ? 1.0 : font.includes('VT323') ? 0.5 : 0.62;
  return Array.from(text).length * size * factor;
};

const names = ['', 'Ğ'.repeat(16), 'a'];

test('no overlaps and nothing outside the card for all 36 combinations', () => {
  for (const p of PLAYER_PERSONALITIES)
    for (const d of DEVELOPER_PERSONALITIES)
      for (const name of names) {
        const ops = layoutCard({ player: p.id, developer: d.id, name, playerMatch: 100, developerMatch: 7 }, measure);
        assert.deepEqual(findOverlaps(ops), [], `${p.id}+${d.id}`);
        for (const op of ops.filter((o) => o.box)) {
          const { x, y, w, h } = op.box;
          assert.ok(x >= 40 && y >= 40 && x + w <= CARD_WIDTH - 40 && y + h <= CARD_HEIGHT - 40, `${op.role ?? op.type} outside frame`);
        }
        for (const op of ops.filter((o) => o.type === 'text'))
          for (const line of op.lines) assert.ok(measure(line, op.font) <= op.box.w + 0.01, `overflow: ${line}`);
      }
});

test('card shows both identities and the footer', () => {
  const ops = layoutCard({ player: 'explorer', developer: 'bughunter' }, measure);
  const text = ops.filter((o) => o.lines).flatMap((o) => o.lines).join(' ') + ops.filter((o) => o.text).map((o) => o.text).join(' ');
  for (const s of ['WRAPPED 2026', 'PLAYER IDENTITY', 'DEVELOPER IDENTITY', 'EXPLORER', 'BUG', 'PLAY. CREATE. REPEAT.', 'DEVQUEST', 'ANONİM']) {
    assert.ok(text.includes(s), s);
  }
});

test('invalid card data is rejected', () => {
  for (const data of [null, {}, { player: 'x', developer: 'bughunter' }, { player: 'explorer', developer: '__proto__' }, { player: 'bughunter', developer: 'explorer' }]) {
    assert.throws(() => layoutCard(data, measure), /INVALID_CARD_DATA/);
  }
});

test('user name is sanitised before reaching the card', () => {
  const ops = layoutCard({ player: 'explorer', developer: 'bughunter', name: '<script>x</script>' }, measure);
  const line = ops.find((o) => o.role === 'player-name').lines.join('');
  assert.doesNotMatch(line, /[<>/]/);
});

test('match percentages are clamped', () => {
  const ops = layoutCard({ player: 'explorer', developer: 'bughunter', playerMatch: 9999, developerMatch: -5 }, measure);
  const labels = ops.filter((o) => o.role === 'label').map((o) => o.lines.join(''));
  assert.ok(labels[0].includes('100%') && labels[1].includes('0%'));
});

test('wrapLines breaks very long words and fitText truncates when needed', () => {
  const lines = wrapLines('x'.repeat(50), 100, measure, '10px VT323');
  assert.ok(lines.length > 1 && lines.every((l) => measure(l, '10px VT323') <= 100));
  const fit = fitText('word '.repeat(200), { family: 'VT323', maxSize: 30, minSize: 20, width: 200, height: 60, maxLines: 2 }, measure);
  assert.equal(fit.lines.length, 2);
  assert.ok(fit.lines[1].endsWith('…'));
});

// ---------- single-identity cards ----------
import { cardKind } from '../js/card.js';
import { fileNameFor, isInAppBrowser, isIOS } from '../js/export.js';

test('single player / developer cards: no overlaps, inside the frame, no overflow', () => {
  const cases = [
    ...PLAYER_PERSONALITIES.map((p) => ({ player: p.id, playerMatch: 100 })),
    ...DEVELOPER_PERSONALITIES.map((d) => ({ developer: d.id, developerMatch: 3 })),
  ];
  for (const base of cases)
    for (const name of names) {
      const ops = layoutCard({ ...base, name }, measure);
      assert.deepEqual(findOverlaps(ops), [], JSON.stringify(base));
      for (const op of ops.filter((o) => o.box)) {
        const { x, y, w, h } = op.box;
        assert.ok(x >= 40 && y >= 40 && x + w <= CARD_WIDTH - 40 && y + h <= CARD_HEIGHT - 40, `${op.role ?? op.type} outside frame`);
      }
      for (const op of ops.filter((o) => o.type === 'text'))
        for (const line of op.lines) assert.ok(measure(line, op.font) <= op.box.w + 0.01, `overflow: ${line}`);
    }
});

test('three card types contain exactly the right identities and the community branding', () => {
  const text = (ops) => ops.filter((o) => o.lines).flatMap((o) => o.lines).join(' ') + ' ' + ops.filter((o) => o.text).map((o) => o.text).join(' ');
  const p = text(layoutCard({ player: 'cozy' }, measure));
  assert.ok(p.includes('PLAYER IDENTITY') && p.includes('COZY') && !p.includes('DEVELOPER IDENTITY'));
  const d = text(layoutCard({ developer: 'architect' }, measure));
  assert.ok(d.includes('DEVELOPER IDENTITY') && d.includes('ARCHITECT') && !d.includes('PLAYER IDENTITY'));
  const b = text(layoutCard({ player: 'cozy', developer: 'architect' }, measure));
  assert.ok(b.includes('PLAYER IDENTITY') && b.includes('DEVELOPER IDENTITY'));
  for (const t of [p, d, b]) {
    for (const s of ['WRAPPED 2026', 'DEVQUEST', 'OYUN GELİŞTİRME TOPLULUĞU', 'PLAY. CREATE. REPEAT.']) assert.ok(t.includes(s), s);
  }
  assert.equal(layoutCard({ player: 'cozy' }, measure).filter((o) => o.type === 'stage').length, 1);
  assert.equal(layoutCard({ player: 'cozy', developer: 'architect' }, measure).filter((o) => o.type === 'stage').length, 2);
});

test('cardKind validates every combination', () => {
  assert.equal(cardKind({ player: 'explorer' }), 'player');
  assert.equal(cardKind({ developer: 'wizard' }), 'developer');
  assert.equal(cardKind({ player: 'explorer', developer: 'wizard' }), 'both');
  assert.equal(cardKind({ player: 'explorer', developer: undefined }), 'player');
  for (const bad of [{ player: 'wizard' }, { developer: 'explorer' }, { player: 'explorer', developer: 'x' }, { player: '' }, { developer: '__proto__' }]) {
    assert.throws(() => cardKind(bad), /INVALID_CARD_DATA/);
  }
});

test('export file names are clear and built only from whitelisted ids', () => {
  assert.equal(fileNameFor({ player: 'explorer' }), 'devquest-wrapped-2026-player-explorer.png');
  assert.equal(fileNameFor({ developer: 'bughunter' }), 'devquest-wrapped-2026-developer-bughunter.png');
  assert.equal(fileNameFor({ player: 'explorer', developer: 'bughunter' }), 'devquest-wrapped-2026-explorer-bughunter.png');
  assert.throws(() => fileNameFor({ player: '../../etc/passwd' }));
  assert.throws(() => fileNameFor({ developer: 'bughunter"><script>' }));
});

test('platform hints for mobile download behaviour', () => {
  assert.equal(isInAppBrowser('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) ... Instagram 300.0.0'), true);
  assert.equal(isInAppBrowser('Mozilla/5.0 (Linux; Android 14) ... [FB_IAB/FB4A;FBAV/450.0]'), true);
  assert.equal(isInAppBrowser('Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36'), false);
  assert.equal(isIOS('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)'), true);
  assert.equal(isIOS('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5), true);
  assert.equal(isIOS('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0), false);
  assert.equal(isIOS('Mozilla/5.0 (Windows NT 10.0; Win64; x64)'), false);
});
