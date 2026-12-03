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
