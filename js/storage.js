// Progress persistence. Only the chosen identity mode and option ids are kept — no name, no result, no personal data —
// and only in sessionStorage, so everything disappears when the tab is closed.
// Anything read back is treated as untrusted: size-limited, schema-checked and re-validated against
// the real question list. Results are never stored; they are always recomputed from the answers.

import { QUIZZES, QUIZ_KEYS } from './questions.js';
import { isMode } from './flow.js';

export const STORAGE_KEY = 'devquest-wrapped:v1';
export const MAX_STORED_BYTES = 2048;

export const emptyState = () => ({ player: {}, developer: {} });

const isPlainObject = (v) =>
  v !== null && typeof v === 'object' && !Array.isArray(v) &&
  (Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null);

/** Keeps only answers whose question and option exist. Returns a fresh null-prototype-free object. */
export function cleanAnswers(quizKey, raw) {
  const out = {};
  if (!isPlainObject(raw) || !Object.hasOwn(QUIZZES, quizKey)) return out;
  for (const qu of QUIZZES[quizKey].questions) {
    if (!Object.hasOwn(raw, qu.id)) continue;
    const value = raw[qu.id];
    if (typeof value === 'string' && qu.options.some((op) => op.id === value)) out[qu.id] = value;
  }
  return out;
}

/** Parses a stored string into a safe state. Any problem → empty state. Never throws. */
export function parseStoredState(raw) {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > MAX_STORED_BYTES) return emptyState();
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return emptyState();
  }
  if (!isPlainObject(data) || data.v !== 1 || !isPlainObject(data.answers)) return emptyState();
  const state = emptyState();
  for (const key of QUIZ_KEYS) state[key] = cleanAnswers(key, data.answers[key]);
  if (isMode(data.mode)) state.mode = data.mode; // unknown modes are dropped
  return state;
}

export function serializeState(state) {
  const answers = {};
  for (const key of QUIZ_KEYS) answers[key] = cleanAnswers(key, state?.[key]);
  return JSON.stringify(isMode(state?.mode) ? { v: 1, mode: state.mode, answers } : { v: 1, answers });
}

/** Thin wrapper around a Storage object (injectable for tests). All failures are swallowed. */
export function createStore(storage) {
  return {
    load() {
      try {
        return parseStoredState(storage?.getItem(STORAGE_KEY) ?? '');
      } catch {
        return emptyState();
      }
    },
    save(state) {
      try {
        storage?.setItem(STORAGE_KEY, serializeState(state));
      } catch {
        /* storage full or disabled — the app keeps working in memory */
      }
    },
    clear() {
      try {
        storage?.removeItem(STORAGE_KEY);
      } catch {
        /* ignore */
      }
    },
  };
}
