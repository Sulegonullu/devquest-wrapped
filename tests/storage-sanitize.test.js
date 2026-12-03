import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStoredState, serializeState, createStore, STORAGE_KEY, MAX_STORED_BYTES, emptyState } from '../js/storage.js';
import { sanitizeName, upperTR, NAME_MAX_LENGTH } from '../js/sanitize.js';

const valid = JSON.stringify({ v: 1, answers: { player: { p1: 'a', p2: 'd' }, developer: { d1: 'c' } } });

test('valid stored state round-trips', () => {
  const s = parseStoredState(valid);
  assert.deepEqual(s, { player: { p1: 'a', p2: 'd' }, developer: { d1: 'c' } });
  assert.deepEqual(parseStoredState(serializeState(s)), s);
});

test('manipulated storage is discarded or cleaned', () => {
  const cases = [
    '', 'null', '[]', '"x"', '{', 'undefined', '{"v":2,"answers":{}}', '{"v":"1","answers":{}}',
    '{"v":1}', '{"v":1,"answers":[]}', '{"v":1,"answers":null}',
    'x'.repeat(MAX_STORED_BYTES + 1),
  ];
  for (const raw of cases) assert.deepEqual(parseStoredState(raw), emptyState(), raw.slice(0, 30));
  for (const raw of [null, undefined, 42, {}]) assert.deepEqual(parseStoredState(raw), emptyState());

  const tampered = JSON.stringify({
    v: 1,
    answers: {
      player: { p1: 'z', p2: 1, p3: ['a'], p4: '<img src=x onerror=alert(1)>', p5: 'b', hacked: 'a', winner: 'explorer' },
      developer: 'bughunter',
      result: { player: 'explorer' },
    },
  });
  assert.deepEqual(parseStoredState(tampered), { player: { p5: 'b' }, developer: {} });
});

test('prototype pollution through storage has no effect', () => {
  const raw = '{"v":1,"answers":{"__proto__":{"polluted":1},"player":{"__proto__":{"p1":"a"},"constructor":"a"}}}';
  const s = parseStoredState(raw);
  assert.deepEqual(s, emptyState());
  assert.equal({}.polluted, undefined);
  assert.equal(Object.getPrototypeOf(s.player), Object.prototype);
});

test('serializeState never writes invalid data', () => {
  const out = JSON.parse(serializeState({ player: { p1: 'a', p9: 'a', p2: 'q' }, developer: null, name: 'secret' }));
  assert.deepEqual(out, { v: 1, answers: { player: { p1: 'a' }, developer: {} } });
});

test('store wrapper survives broken / throwing storage', () => {
  const throwing = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('full'); }, removeItem() { throw new Error('x'); } };
  const s = createStore(throwing);
  assert.deepEqual(s.load(), emptyState());
  assert.doesNotThrow(() => s.save({ player: { p1: 'a' } }));
  assert.doesNotThrow(() => s.clear());
  assert.deepEqual(createStore(null).load(), emptyState());

  const mem = new Map();
  const fake = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) };
  const s2 = createStore(fake);
  s2.save({ player: { p1: 'b' }, developer: {} });
  assert.ok(mem.get(STORAGE_KEY).length < 200);
  assert.deepEqual(s2.load().player, { p1: 'b' });
  s2.clear();
  assert.equal(mem.has(STORAGE_KEY), false);
});

test('sanitizeName strips markup and control characters', () => {
  const payloads = [
    '<script>alert(1)</script>',
    '<img src=x onerror=alert(1)>',
    '"><svg/onload=alert(1)>',
    "javascript:alert('x')",
    '{{constructor.constructor("alert(1)")()}}',
    '‮evil\u0000\u0007',
    '&lt;b&gt;',
  ];
  for (const p of payloads) {
    const out = sanitizeName(p);
    assert.doesNotMatch(out, /[<>"'`&(){}/\\:;=\u0000-\u001f‮]/, `${p} -> ${out}`);
    assert.ok(Array.from(out).length <= NAME_MAX_LENGTH);
  }
});

test('sanitizeName keeps Turkish characters and enforces the length limit', () => {
  assert.equal(sanitizeName('  Şule   Ğüneş_ı.  '), 'Şule Ğüneş_ı.');
  assert.equal(sanitizeName('İÇÖŞÜĞ çöşüğı'), 'İÇÖŞÜĞ çöşüğı');
  assert.equal(Array.from(sanitizeName('Ğ'.repeat(40))).length, NAME_MAX_LENGTH);
  assert.equal(sanitizeName(''), '');
  for (const v of [null, undefined, 5, {}, []]) assert.equal(sanitizeName(v), '');
});

test('upperTR uses Turkish casing', () => {
  assert.equal(upperTR('istanbul ılık'), 'İSTANBUL ILIK');
});
