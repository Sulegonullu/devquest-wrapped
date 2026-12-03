import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scoreQuiz, calculatePersonality, validateAnswers, isQuizComplete, ScoringError } from '../js/scoring.js';
import { QUIZZES } from '../js/questions.js';
import { PLAYER_PERSONALITIES, DEVELOPER_PERSONALITIES } from '../js/personalities.js';

const all = (key, optionId) => Object.fromEntries(QUIZZES[key].questions.map((q) => [q.id, optionId]));

/** Enumerates every possible answer combination (4^7 = 16384 per quiz). */
function* combos(questions) {
  const n = questions.length;
  const total = 4 ** n;
  for (let i = 0; i < total; i++) {
    const answers = {};
    let x = i;
    for (const q of questions) {
      answers[q.id] = q.options[x % 4].id;
      x = Math.floor(x / 4);
    }
    yield answers;
  }
}

for (const [key, list] of [['player', PLAYER_PERSONALITIES], ['developer', DEVELOPER_PERSONALITIES]]) {
  test(`${key}: every one of the 6 personalities is reachable`, () => {
    const counts = Object.fromEntries(list.map((p) => [p.id, 0]));
    for (const answers of combos(QUIZZES[key].questions)) counts[scoreQuiz(key, answers).winner] += 1;
    for (const p of list) assert.ok(counts[p.id] > 0, `${p.id} never wins`);
    // no personality should dominate absurdly (sanity check on balance)
    const max = Math.max(...Object.values(counts));
    const min = Math.min(...Object.values(counts));
    assert.ok(min / max > 0.25, `distribution too unbalanced: ${JSON.stringify(counts)}`);
  });

  test(`${key}: same answers always give the same result`, () => {
    const answers = all(key, 'b');
    const first = scoreQuiz(key, answers);
    for (let i = 0; i < 50; i++) assert.deepEqual(scoreQuiz(key, { ...answers }), first);
  });

  test(`${key}: missing answers block the result`, () => {
    const answers = all(key, 'a');
    delete answers[QUIZZES[key].questions[3].id];
    assert.throws(() => scoreQuiz(key, answers), (e) => e instanceof ScoringError && e.code === 'MISSING_ANSWER');
    assert.throws(() => scoreQuiz(key, {}), (e) => e.code === 'MISSING_ANSWER');
    assert.equal(isQuizComplete(key, answers), false);
  });

  test(`${key}: invalid options and unknown questions are rejected`, () => {
    const bad = [
      { ...all(key, 'a'), [QUIZZES[key].questions[0].id]: 'z' },
      { ...all(key, 'a'), [QUIZZES[key].questions[0].id]: 1 },
      { ...all(key, 'a'), [QUIZZES[key].questions[0].id]: null },
      { ...all(key, 'a'), [QUIZZES[key].questions[0].id]: ['a'] },
      { ...all(key, 'a'), [QUIZZES[key].questions[0].id]: '<script>alert(1)</script>' },
      { ...all(key, 'a'), extra: 'a' },
    ];
    for (const answers of bad) assert.throws(() => scoreQuiz(key, answers), ScoringError);
  });
}

test('non-object inputs are rejected', () => {
  for (const input of [null, undefined, 'a', 42, [], new Map(), new Date()]) {
    assert.throws(() => scoreQuiz('player', input), (e) => e.code === 'INVALID_INPUT');
  }
});

test('prototype pollution keys are not accepted', () => {
  const payload = JSON.parse('{"__proto__": {"polluted": true}, "p1": "a"}');
  assert.throws(() => scoreQuiz('player', payload), ScoringError);
  assert.equal({}.polluted, undefined);
  const viaCtor = { ...all('player', 'a'), constructor: 'a' };
  assert.throws(() => scoreQuiz('player', viaCtor), (e) => e.code === 'UNKNOWN_QUESTION');
});

test('unknown quiz key is rejected', () => {
  assert.throws(() => scoreQuiz('admin', {}), (e) => e.code === 'UNKNOWN_QUIZ');
  assert.throws(() => scoreQuiz('__proto__', {}), (e) => e.code === 'UNKNOWN_QUIZ');
  assert.equal(isQuizComplete('toString', {}), false);
});

test('player and developer are scored independently', () => {
  const p1 = scoreQuiz('player', all('player', 'a'));
  // developer answers must not influence the player result and vice versa
  const p2 = scoreQuiz('player', all('player', 'a'));
  assert.deepEqual(p1, p2);
  assert.ok(PLAYER_PERSONALITIES.some((p) => p.id === p1.winner));
  const d = scoreQuiz('developer', all('developer', 'a'));
  assert.ok(DEVELOPER_PERSONALITIES.some((p) => p.id === d.winner));
  // a developer answer set is invalid for the player quiz
  assert.throws(() => scoreQuiz('player', all('developer', 'a')), ScoringError);
});

test('tie-break: total, then primary hits, then list order', () => {
  const XYZ = [{ id: 'x' }, { id: 'y' }, { id: 'z' }];
  const one = (id, weights) => ({ id, options: [{ id: 'a', weights }] });
  const allA = (qs) => Object.fromEntries(qs.map((q) => [q.id, 'a']));

  // 1) highest total wins: y = 2 + 4 = 6 beats z = 2
  const byTotal = [one('q1', { z: 2, y: 2 }), one('q2', { y: 4 })];
  assert.equal(calculatePersonality(byTotal, XYZ, allA(byTotal)).winner, 'y');

  // 2) equal totals (x = 5, y = 5) → more primary hits wins (y: 2 hits, x: 1), even though x is listed first
  const byHits = [one('q1', { x: 3 }), one('q2', { y: 2, x: 1 }), one('q3', { y: 2, x: 1 }), one('q4', { z: 2, y: 1 })];
  const r = calculatePersonality(byHits, XYZ, allA(byHits));
  assert.equal(r.scores.x, r.scores.y);
  assert.equal(r.winner, 'y');

  // 3) equal totals and equal hits (x = 4, y = 4, one hit each) → personality list order decides
  const byOrder = [one('q1', { x: 3, y: 1 }), one('q2', { y: 3, x: 1 })];
  assert.equal(calculatePersonality(byOrder, XYZ, allA(byOrder)).winner, 'x');
  assert.equal(calculatePersonality(byOrder, [{ id: 'y' }, { id: 'x' }], allA(byOrder)).winner, 'y');
});

test('match percentage is within 0..100', () => {
  for (const key of ['player', 'developer']) {
    for (const answers of combos(QUIZZES[key].questions)) {
      const { match } = scoreQuiz(key, answers);
      assert.ok(match >= 0 && match <= 100);
    }
  }
});

test('validateAnswers reports progress without throwing', () => {
  const qs = QUIZZES.player.questions;
  assert.deepEqual(validateAnswers(qs, { p1: 'a' }), { valid: true, complete: false, errors: [] });
  assert.equal(validateAnswers(qs, all('player', 'c')).complete, true);
});
