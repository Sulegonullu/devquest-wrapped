import { test } from 'node:test';
import assert from 'node:assert/strict';
import { QUIZZES } from '../js/questions.js';
import { PLAYER_PERSONALITIES, DEVELOPER_PERSONALITIES } from '../js/personalities.js';
import { getSprite, SPRITE_IDS, SPRITE_SIZE } from '../js/sprites.js';

const groups = { player: PLAYER_PERSONALITIES, developer: DEVELOPER_PERSONALITIES };

for (const [key, quiz] of Object.entries(QUIZZES)) {
  test(`${key}: 6-8 questions, 4 options each, valid weights`, () => {
    const ids = new Set(groups[key].map((p) => p.id));
    assert.ok(quiz.questions.length >= 6 && quiz.questions.length <= 8);
    assert.equal(new Set(quiz.questions.map((q) => q.id)).size, quiz.questions.length);
    for (const q of quiz.questions) {
      assert.equal(q.options.length, 4, q.id);
      assert.equal(new Set(q.options.map((o) => o.id)).size, 4);
      for (const o of q.options) {
        assert.ok(o.text.length > 0 && o.text.length < 80, `${q.id}/${o.id} text length`);
        const entries = Object.entries(o.weights);
        assert.ok(entries.length > 0);
        for (const [pid, pts] of entries) {
          assert.ok(ids.has(pid), `${q.id}/${o.id} unknown personality ${pid}`);
          assert.ok(Number.isInteger(pts) && pts > 0);
        }
      }
    }
  });
}

test('12 personalities, each fully described', () => {
  const all = [...PLAYER_PERSONALITIES, ...DEVELOPER_PERSONALITIES];
  assert.equal(all.length, 12);
  assert.equal(new Set(all.map((p) => p.id)).size, 12);
  for (const p of all) {
    assert.match(p.name, /^THE [A-Z ]+$/);
    assert.match(p.accent, /^#[0-9A-F]{6}$/i);
    assert.ok(p.description.length > 60 && p.description.length < 260, p.id);
    assert.equal(p.stats.length, 3);
    for (const [label, v] of p.stats) assert.ok(label && v >= 0 && v <= 10);
  }
});

test('every personality has its own sprite', () => {
  const all = [...PLAYER_PERSONALITIES, ...DEVELOPER_PERSONALITIES].map((p) => p.id).sort();
  assert.deepEqual([...SPRITE_IDS].sort(), all);
});

const COLOR = /^(#[0-9a-fA-F]{6}|rgba\(\d+,\d+,\d+,[\d.]+\))$/;
const mask = (id) => getSprite(id).map((row) => row.map((c) => (c && !c.startsWith('rgba') ? 1 : 0)));

test('sprites are 40x40, non-empty and use valid colours', () => {
  for (const id of SPRITE_IDS) {
    const g = getSprite(id);
    assert.equal(g.length, SPRITE_SIZE);
    let filled = 0;
    for (const row of g) {
      assert.equal(row.length, SPRITE_SIZE);
      for (const c of row) if (c) { assert.match(c, COLOR, `${id}: ${c}`); filled++; }
    }
    assert.ok(filled > 300, `${id} too empty (${filled})`);
  }
});

test('characters have distinct silhouettes (not recolours of each other)', () => {
  const masks = Object.fromEntries(SPRITE_IDS.map((id) => [id, mask(id)]));
  for (let a = 0; a < SPRITE_IDS.length; a++)
    for (let b = a + 1; b < SPRITE_IDS.length; b++) {
      const A = masks[SPRITE_IDS[a]];
      const B = masks[SPRITE_IDS[b]];
      let diff = 0;
      for (let y = 0; y < SPRITE_SIZE; y++) for (let x = 0; x < SPRITE_SIZE; x++) diff += A[y][x] !== B[y][x];
      assert.ok(diff >= 120, `${SPRITE_IDS[a]} vs ${SPRITE_IDS[b]} silhouettes differ by only ${diff}px`);
    }
});

test('unknown sprite ids are rejected', () => {
  for (const bad of ['', 'nope', '__proto__', 'constructor']) assert.throws(() => getSprite(bad));
});
