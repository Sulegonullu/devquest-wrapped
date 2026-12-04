import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MODES, MODE_IDS, isMode, quizzesFor, totalQuestions, nextRoute, guardRoute, overallStep, backTarget, afterQuiz,
  resultsFor, answeredCount,
} from '../js/flow.js';
import { QUIZZES } from '../js/questions.js';
import { scoreQuiz } from '../js/scoring.js';
import { parseStoredState, serializeState } from '../js/storage.js';

const all = (key, opt = 'a') => Object.fromEntries(QUIZZES[key].questions.map((q) => [q.id, opt]));
const full = { player: all('player', 'b'), developer: all('developer', 'c') };
const none = { player: {}, developer: {} };

test('three modes with the right quizzes and question counts', () => {
  assert.deepEqual(MODE_IDS, ['player', 'developer', 'both']);
  assert.deepEqual(quizzesFor('player'), ['player']);
  assert.deepEqual(quizzesFor('developer'), ['developer']);
  assert.deepEqual(quizzesFor('both'), ['player', 'developer']);
  assert.equal(totalQuestions('player'), 7);
  assert.equal(totalQuestions('developer'), 7);
  assert.equal(totalQuestions('both'), 14);
  for (const bad of [undefined, null, '', 'admin', '__proto__', 'toString', 1, {}]) {
    assert.equal(isMode(bad), false);
    assert.deepEqual(quizzesFor(bad), []);
  }
});

test('player mode shows only player questions', () => {
  assert.equal(nextRoute('player', none), '#/player');
  assert.equal(nextRoute('player', { ...none, player: full.player }), '#/result');
  assert.equal(guardRoute('#/developer', 'player', none), '#/player');
  assert.equal(guardRoute('#/player', 'player', none), null);
  assert.equal(afterQuiz('player', 'player'), '#/result');
});

test('developer mode shows only developer questions', () => {
  assert.equal(nextRoute('developer', none), '#/developer');
  assert.equal(guardRoute('#/player', 'developer', none), '#/developer');
  assert.equal(guardRoute('#/developer', 'developer', none), null);
  assert.equal(nextRoute('developer', { ...none, developer: full.developer }), '#/result');
  assert.equal(afterQuiz('developer', 'developer'), '#/result');
});

test('both mode goes player 1..7 then developer 8..14', () => {
  assert.equal(nextRoute('both', none), '#/player');
  assert.equal(nextRoute('both', { ...none, player: full.player }), '#/developer');
  assert.equal(nextRoute('both', full), '#/result');
  assert.equal(afterQuiz('both', 'player'), '#/developer');
  assert.equal(afterQuiz('both', 'developer'), '#/result');
  const steps = [];
  for (const key of quizzesFor('both')) QUIZZES[key].questions.forEach((_, i) => steps.push(overallStep('both', key, i).step));
  assert.deepEqual(steps, Array.from({ length: 14 }, (_, i) => i + 1));
  assert.deepEqual(overallStep('both', 'developer', 0), { step: 8, total: 14, part: 2, parts: 2 });
  assert.equal(overallStep('player', 'developer', 0), null);
});

test('back navigation is consistent across quiz boundaries', () => {
  assert.deepEqual(backTarget('both', 'player', 3), { quiz: 'player', index: 2 });
  assert.deepEqual(backTarget('both', 'developer', 0), { quiz: 'player', index: 6 });
  assert.deepEqual(backTarget('both', 'player', 0), { route: '#/select' });
  assert.deepEqual(backTarget('player', 'player', 0), { route: '#/select' });
  assert.deepEqual(backTarget('developer', 'developer', 0), { route: '#/select' });
});

test('result route requires a mode and every quiz of that mode', () => {
  assert.equal(guardRoute('#/result', undefined, full), '#/select');
  assert.equal(guardRoute('#/result', 'both', { ...none, player: full.player }), '#/developer');
  assert.equal(guardRoute('#/result', 'both', full), null);
  assert.equal(guardRoute('#/player', undefined, full), '#/select');
  assert.equal(guardRoute('#/', undefined, none), null);
});

test('each mode produces the right card data (scoring unchanged)', () => {
  const p = scoreQuiz('player', full.player);
  const d = scoreQuiz('developer', full.developer);
  assert.deepEqual(resultsFor('player', full), { player: p.winner, playerMatch: p.match });
  assert.deepEqual(resultsFor('developer', full), { developer: d.winner, developerMatch: d.match });
  assert.deepEqual(resultsFor('both', full), { player: p.winner, playerMatch: p.match, developer: d.winner, developerMatch: d.match });
  assert.equal(resultsFor('both', { ...full, developer: {} }), null);
  assert.equal(resultsFor('nope', full), null);
});

test('answeredCount only counts questions of the mode', () => {
  const state = { player: { p1: 'a', p2: 'b' }, developer: { d1: 'a' } };
  assert.equal(answeredCount('player', state), 2);
  assert.equal(answeredCount('developer', state), 1);
  assert.equal(answeredCount('both', state), 3);
  assert.equal(answeredCount('both', null), 0);
});

test('mode is persisted, validated and optional in storage', () => {
  for (const mode of MODE_IDS) {
    assert.equal(parseStoredState(serializeState({ ...none, mode })).mode, mode);
  }
  assert.equal(parseStoredState('{"v":1,"mode":"admin","answers":{}}').mode, undefined);
  assert.equal(parseStoredState('{"v":1,"mode":"__proto__","answers":{}}').mode, undefined);
  assert.equal(parseStoredState('{"v":1,"mode":["both"],"answers":{}}').mode, undefined);
  assert.equal(JSON.parse(serializeState({ ...none, mode: 'evil' })).mode, undefined);
  assert.ok(Object.isFrozen(MODES.both.quizzes));
});
