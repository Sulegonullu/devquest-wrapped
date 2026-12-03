// Personality scoring. Pure and deterministic — no randomness, no DOM, no storage.
//
// Rules
//  1. Every question must be answered with one of its own option ids, otherwise no result is produced.
//  2. Each chosen option adds its weights to the personalities it names.
//  3. Highest total wins. Ties are broken, in order, by:
//       a) "primary hits": how many chosen options gave that personality their highest weight,
//       b) the fixed order of the personality list (earlier wins).
//  The same answers therefore always produce the same result.

import { QUIZZES } from './questions.js';
import { PLAYER_PERSONALITIES, DEVELOPER_PERSONALITIES } from './personalities.js';

export class ScoringError extends Error {
  constructor(code, detail) {
    super(code);
    this.name = 'ScoringError';
    this.code = code;
    this.detail = detail;
  }
}

const PERSONALITIES = Object.freeze({
  player: PLAYER_PERSONALITIES,
  developer: DEVELOPER_PERSONALITIES,
});

const isPlainObject = (value) => {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
};

/**
 * Checks an answers object against a question list.
 * Returns { valid, complete, errors[] } — never throws.
 */
export function validateAnswers(questions, answers) {
  const errors = [];
  if (!isPlainObject(answers)) {
    return { valid: false, complete: false, errors: [{ code: 'INVALID_INPUT' }] };
  }
  const known = new Map(questions.map((qu) => [qu.id, qu]));
  for (const key of Object.keys(answers)) {
    if (!known.has(key)) errors.push({ code: 'UNKNOWN_QUESTION', question: key });
  }
  let answered = 0;
  for (const qu of questions) {
    if (!Object.hasOwn(answers, qu.id)) continue;
    const value = answers[qu.id];
    if (typeof value !== 'string' || !qu.options.some((op) => op.id === value)) {
      errors.push({ code: 'INVALID_OPTION', question: qu.id });
    } else {
      answered += 1;
    }
  }
  return { valid: errors.length === 0, complete: errors.length === 0 && answered === questions.length, errors };
}

/**
 * Generic scorer used by both quizzes.
 * @returns {{ winner: string, scores: Record<string, number>, ranking: string[], match: number }}
 */
export function calculatePersonality(questions, personalities, answers) {
  const check = validateAnswers(questions, answers);
  if (!check.valid) throw new ScoringError(check.errors[0].code, check.errors[0]);
  const missing = questions.filter((qu) => !Object.hasOwn(answers, qu.id)).map((qu) => qu.id);
  if (missing.length) throw new ScoringError('MISSING_ANSWER', { questions: missing });

  const ids = personalities.map((p) => p.id);
  const scores = Object.fromEntries(ids.map((id) => [id, 0]));
  const primaryHits = Object.fromEntries(ids.map((id) => [id, 0]));
  const maxPossible = Object.fromEntries(ids.map((id) => [id, 0]));

  for (const qu of questions) {
    for (const id of ids) {
      maxPossible[id] += Math.max(0, ...qu.options.map((op) => (Object.hasOwn(op.weights, id) ? op.weights[id] : 0)));
    }
    const option = qu.options.find((op) => op.id === answers[qu.id]);
    const top = Math.max(...Object.values(option.weights));
    for (const [id, points] of Object.entries(option.weights)) {
      if (!Object.hasOwn(scores, id)) throw new ScoringError('UNKNOWN_PERSONALITY', { id });
      scores[id] += points;
      if (points === top) primaryHits[id] += 1;
    }
  }

  const ranking = [...ids].sort(
    (x, y) => scores[y] - scores[x] || primaryHits[y] - primaryHits[x] || ids.indexOf(x) - ids.indexOf(y),
  );
  const winner = ranking[0];
  const match = maxPossible[winner] ? Math.round((scores[winner] / maxPossible[winner]) * 100) : 0;
  return { winner, scores, ranking, match };
}

/** Scores one of the two quizzes by key ('player' | 'developer'). Each quiz is independent. */
export function scoreQuiz(quizKey, answers) {
  if (!Object.hasOwn(QUIZZES, quizKey)) throw new ScoringError('UNKNOWN_QUIZ', { quizKey });
  return calculatePersonality(QUIZZES[quizKey].questions, PERSONALITIES[quizKey], answers);
}

/** Convenience: true when every question of the quiz has a valid answer. */
export function isQuizComplete(quizKey, answers) {
  if (!Object.hasOwn(QUIZZES, quizKey)) return false;
  return validateAnswers(QUIZZES[quizKey].questions, answers).complete;
}
