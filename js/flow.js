// User flow rules for the three identity modes. Pure — no DOM, importable from Node tests.
//   player    → 7 player questions   → single player card
//   developer → 7 developer questions → single developer card
//   both      → 7 player + 7 developer questions (in that order) → combined card

import { QUIZZES } from './questions.js';
import { scoreQuiz, isQuizComplete } from './scoring.js';

export const MODES = Object.freeze({
  player: Object.freeze({ id: 'player', quizzes: Object.freeze(['player']), title: 'PLAYER IDENTITY' }),
  developer: Object.freeze({ id: 'developer', quizzes: Object.freeze(['developer']), title: 'DEVELOPER IDENTITY' }),
  both: Object.freeze({ id: 'both', quizzes: Object.freeze(['player', 'developer']), title: 'BOTH IDENTITIES' }),
});

export const MODE_IDS = Object.freeze(Object.keys(MODES));

export const isMode = (mode) => typeof mode === 'string' && Object.hasOwn(MODES, mode);

export function quizzesFor(mode) {
  return isMode(mode) ? MODES[mode].quizzes : [];
}

export function totalQuestions(mode) {
  return quizzesFor(mode).reduce((sum, key) => sum + QUIZZES[key].questions.length, 0);
}

const answersOf = (state, key) => (state && typeof state[key] === 'object' && state[key]) || {};

/** Number of answered questions that count for this mode. */
export function answeredCount(mode, state) {
  return quizzesFor(mode).reduce(
    (sum, key) => sum + QUIZZES[key].questions.filter((q) => Object.hasOwn(answersOf(state, key), q.id)).length,
    0,
  );
}

/** Where the user should be now: the selection screen, the first unfinished quiz, or the result. */
export function nextRoute(mode, state) {
  if (!isMode(mode)) return '#/select';
  for (const key of MODES[mode].quizzes) {
    if (!isQuizComplete(key, answersOf(state, key))) return `#/${key}`;
  }
  return '#/result';
}

/**
 * Route guard. Returns null when the route may be shown, otherwise the hash to redirect to.
 * Quiz and result routes need a chosen mode; a quiz must belong to the mode; the result needs every quiz done.
 */
export function guardRoute(route, mode, state) {
  if (route === '#/player' || route === '#/developer') {
    if (!isMode(mode)) return '#/select';
    return MODES[mode].quizzes.includes(route.slice(2)) ? null : nextRoute(mode, state);
  }
  if (route === '#/result') {
    if (!isMode(mode)) return '#/select';
    const target = nextRoute(mode, state);
    return target === '#/result' ? null : target;
  }
  return null;
}

/** "Question N of total" across the whole mode (Both counts 1..14). */
export function overallStep(mode, quizKey, index) {
  const keys = quizzesFor(mode);
  const pos = keys.indexOf(quizKey);
  if (pos === -1) return null;
  const offset = keys.slice(0, pos).reduce((s, k) => s + QUIZZES[k].questions.length, 0);
  return { step: offset + index + 1, total: totalQuestions(mode), part: pos + 1, parts: keys.length };
}

/** Where BACK goes from question `index` of `quizKey`. */
export function backTarget(mode, quizKey, index) {
  if (index > 0) return { quiz: quizKey, index: index - 1 };
  const keys = quizzesFor(mode);
  const pos = keys.indexOf(quizKey);
  if (pos > 0) {
    const prev = keys[pos - 1];
    return { quiz: prev, index: QUIZZES[prev].questions.length - 1 };
  }
  return { route: '#/select' };
}

/** Where finishing `quizKey` leads: the next quiz in the mode, or the result. */
export function afterQuiz(mode, quizKey) {
  const keys = quizzesFor(mode);
  const pos = keys.indexOf(quizKey);
  return pos !== -1 && pos < keys.length - 1 ? `#/${keys[pos + 1]}` : '#/result';
}

/** Card data for the mode, or null if something is missing. Results are always recomputed. */
export function resultsFor(mode, state) {
  if (!isMode(mode)) return null;
  const data = {};
  for (const key of MODES[mode].quizzes) {
    const answers = answersOf(state, key);
    if (!isQuizComplete(key, answers)) return null;
    const r = scoreQuiz(key, answers);
    data[key] = r.winner;
    data[`${key}Match`] = r.match;
  }
  return data;
}
