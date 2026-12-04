// App shell: hash router + screens (landing → identity selection → quiz(zes) → result).
// All rendering goes through dom.js (textContent only). Results are always recomputed from answers.

import { h, clear } from './dom.js';
import { QUIZZES } from './questions.js';
import { PLAYER_BY_ID, DEVELOPER_BY_ID } from './personalities.js';
import { isQuizComplete } from './scoring.js';
import { createStore, emptyState, cleanAnswers } from './storage.js';
import {
  MODES, isMode, nextRoute, guardRoute, overallStep, backTarget, afterQuiz, resultsFor, answeredCount, totalQuestions,
} from './flow.js';
import { drawSprite, SPRITE_SIZE } from './sprites.js';
import { renderCard, CARD_WIDTH, CARD_HEIGHT } from './card.js';
import { sanitizeName, NAME_MAX_LENGTH } from './sanitize.js';
import {
  buildCardPng, downloadBlob, canShareFiles, shareBlob, friendlyMessage, waitForFonts,
  isInAppBrowser, isIOS, supportsDownloadAttribute, canCopyImage, copyImage,
} from './export.js';

const app = document.getElementById('app');
const store = createStore(safeSessionStorage());
let state = store.load();
let playerName = ''; // memory only — never stored
const cursor = { player: firstUnanswered('player'), developer: firstUnanswered('developer') };
const ui = { selection: state.mode ?? null, lastProgress: 0, leaving: false };

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const wait = (ms) => new Promise((r) => setTimeout(r, reducedMotion() ? Math.min(ms, 60) : ms));
const TR_CHARS = /[çğıİöşüÇĞÖŞÜ]/;

function safeSessionStorage() {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

// Pause decorative animations while the tab is hidden.
document.addEventListener('visibilitychange', () => {
  document.documentElement.classList.toggle('is-paused', document.hidden);
});

// ---------- small helpers ----------
function spriteCanvas(id, scale, label, extraClass = '') {
  const c = h('canvas', {
    class: `sprite ${extraClass}`.trim(), width: SPRITE_SIZE * scale, height: SPRITE_SIZE * scale,
    role: label ? 'img' : null, 'aria-label': label || null, 'aria-hidden': label ? null : 'true',
  });
  const ctx = c.getContext('2d');
  if (ctx) drawSprite(ctx, id, 0, 0, scale);
  return c;
}

function pixelButton(label, opts = {}) {
  const { variant = 'primary', onClick, disabled, action, size = '' } = opts;
  // Press Start 2P draws "İ" like "i" — Turkish labels use Pixelify Sans instead.
  const tr = TR_CHARS.test(label) ? ' px-btn--tr' : '';
  return h('button', {
    class: `px-btn px-btn--${variant}${size ? ` px-btn--${size}` : ''}${tr}`,
    type: 'button', onClick, disabled, 'data-action': action,
  }, h('span', { class: 'px-btn__label' }, label));
}

function particles(count = 14) {
  return h('div', { class: 'particles', 'aria-hidden': 'true' },
    ...Array.from({ length: count }, () => h('span', { class: 'particle' })));
}

function topbar(backHref, backLabel, ...right) {
  return h('header', { class: 'topbar' },
    h('a', { class: 'topbar__back', href: backHref, 'aria-label': backLabel }, h('span', { 'aria-hidden': 'true' }, '<'), ' ', 'DEVQUEST'),
    h('div', { class: 'topbar__right' }, ...right));
}

/** Plays a short exit animation on the current screen; always resolves quickly. */
function animateOut(el, keyframes, ms = 160) {
  if (!el || reducedMotion() || typeof el.animate !== 'function') return Promise.resolve();
  const anim = el.animate(keyframes, { duration: ms, easing: 'ease-in', fill: 'forwards' });
  return Promise.race([anim.finished.catch(() => {}), new Promise((r) => setTimeout(r, ms + 80))]);
}

async function navigate(hash) {
  if (ui.leaving) return;
  if (location.hash === hash) {
    route();
    return;
  }
  ui.leaving = true;
  await animateOut(app.querySelector('.screen'), [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-10px)' }]);
  ui.leaving = false;
  location.hash = hash;
}

function screen(name, { theme = '', enter = true, focus = true } = {}, ...children) {
  const main = h('main', {
    class: `screen screen--${name}${theme ? ` theme--${theme}` : ''}${enter ? ' screen--enter' : ''}`,
    id: 'main', tabindex: '-1',
  }, ...children);
  clear(app);
  app.append(main);
  document.body.dataset.screen = name;
  if (focus) main.focus({ preventScroll: true });
  window.scrollTo(0, 0);
  return main;
}

function firstUnanswered(key) {
  const qs = QUIZZES[key].questions;
  const idx = qs.findIndex((qu) => !Object.hasOwn(state[key], qu.id));
  return idx === -1 ? qs.length - 1 : idx;
}

function save() {
  store.save(state);
}

function resetAll() {
  state = emptyState();
  cursor.player = 0;
  cursor.developer = 0;
  ui.selection = null;
  playerName = '';
  store.clear();
}

const hasProgress = () => Object.keys(state.player).length + Object.keys(state.developer).length > 0;

// ---------- 1. landing ----------
function renderLanding() {
  const resume = isMode(state.mode) && hasProgress();
  screen('landing', {},
    particles(16),
    h('header', { class: 'landing__head' },
      h('p', { class: 'eyebrow' }, 'DEVQUEST PRESENTS'),
      h('h1', { class: 'logo' },
        h('span', { class: 'logo__top' }, 'WRAPPED'),
        h('span', { class: 'logo__year' }, '2026')),
      h('p', { class: 'slogan' }, 'YOUR GAME. YOUR IDENTITY.')),
    h('div', { class: 'hero', role: 'group', 'aria-label': 'Oyuncu ve geliştirici karakterleri' },
      h('figure', { class: 'hero__char hero__char--player' },
        spriteCanvas('explorer', 6, 'Pixel art oyuncu karakteri: The Explorer', 'idle'),
        h('figcaption', {}, 'PLAYER')),
      h('span', { class: 'hero__plus', 'aria-hidden': 'true' }, '+'),
      h('figure', { class: 'hero__char hero__char--dev' },
        spriteCanvas('wizard', 6, 'Pixel art geliştirici karakteri: The Code Wizard', 'idle idle--late'),
        h('figcaption', {}, 'DEVELOPER'))),
    h('section', { class: 'landing__cta', 'aria-label': 'Başla' },
      h('p', { class: 'question' }, 'Bu yıl oyun dünyasında kimdin?'),
      h('p', { class: 'meta-line' },
        h('span', {}, '~3 dakika'), h('span', { 'aria-hidden': 'true' }, '·'),
        h('span', {}, 'Hesap yok'), h('span', { 'aria-hidden': 'true' }, '·'),
        h('span', {}, 'Cevapların cihazından çıkmaz')),
      resume
        ? pixelButton('CONTINUE YOUR JOURNEY', { size: 'xl', action: 'continue', onClick: () => navigate(nextRoute(state.mode, state)) })
        : pixelButton('START YOUR JOURNEY', { size: 'xl', action: 'start', onClick: () => navigate('#/select') }),
      resume
        ? pixelButton('YENİDEN BAŞLA', { variant: 'ghost', action: 'restart', onClick: () => { resetAll(); navigate('#/select'); } })
        : null),
    h('div', { class: 'ground', 'aria-hidden': 'true' }));
}

// ---------- 2. identity selection ----------
const CHOICES = [
  {
    mode: 'player', title: 'PLAYER IDENTITY', count: '7 SORU', sprites: ['explorer'],
    desc: 'Oyuncu olarak nasıl bir maceracısın? Oyun tarzını keşfet, oyuncu kartını al.',
  },
  {
    mode: 'developer', title: 'DEVELOPER IDENTITY', count: '7 SORU', sprites: ['wizard'],
    desc: 'Oyun geliştirirken hangi rolde parlıyorsun? Geliştirici kartını al.',
  },
  {
    mode: 'both', title: 'BOTH IDENTITIES', count: '14 SORU', sprites: ['explorer', 'wizard'], badge: 'FULL QUEST',
    desc: 'Önce oyuncu, sonra geliştirici. İki kimliğin tek bir birleşik Wrapped kartında.',
  },
];

function renderSelect() {
  const live = h('p', { class: 'sr-only', 'aria-live': 'polite' });
  const cont = pixelButton('CONTINUE', { size: 'lg', action: 'continue', disabled: !ui.selection, onClick: onContinue });
  const hint = h('p', { class: 'bottom-bar__hint', id: 'select-hint' },
    ui.selection ? `${MODES[ui.selection].title} seçildi` : 'Devam etmek için bir kimlik seç');

  const cards = CHOICES.map((c) => {
    const selected = ui.selection === c.mode;
    return h('button', {
      class: `choice choice--${c.mode}${selected ? ' is-selected' : ''}`,
      type: 'button', role: 'radio', 'aria-checked': selected ? 'true' : 'false',
      tabindex: (ui.selection ? selected : c.mode === 'player') ? '0' : '-1',
      'data-option': c.mode, 'aria-label': `${c.title}, ${c.count}. ${c.desc}`,
      onClick: () => select(c.mode),
    },
    c.badge ? h('span', { class: 'choice__badge', 'aria-hidden': 'true' }, c.badge) : null,
    h('span', { class: 'choice__check', 'aria-hidden': 'true' }),
    h('span', { class: `choice__art choice__art--${c.sprites.length}`, 'aria-hidden': 'true' },
      ...c.sprites.map((id) => spriteCanvas(id, 4, '', 'choice__sprite'))),
    h('span', { class: 'choice__body', 'aria-hidden': 'true' },
      h('span', { class: 'choice__count' }, c.count),
      h('span', { class: 'choice__title' }, c.title),
      h('span', { class: 'choice__desc' }, c.desc)));
  });
  const group = h('div', { class: 'choices', role: 'radiogroup', 'aria-labelledby': 'select-title', 'aria-describedby': 'select-hint' }, ...cards);
  group.addEventListener('keydown', (e) => {
    const delta = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (!delta) return;
    e.preventDefault();
    const idx = CHOICES.findIndex((c) => c.mode === (document.activeElement?.dataset?.option));
    const next = CHOICES[(Math.max(idx, 0) + delta + CHOICES.length) % CHOICES.length];
    select(next.mode, true);
  });

  function select(mode, fromKeyboard = false) {
    ui.selection = mode;
    for (const el of group.querySelectorAll('.choice')) {
      const on = el.dataset.option === mode;
      el.classList.toggle('is-selected', on);
      el.setAttribute('aria-checked', on ? 'true' : 'false');
      el.setAttribute('tabindex', on ? '0' : '-1');
      if (on && fromKeyboard) el.focus();
      if (on) el.scrollIntoView({ block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' });
    }
    const main = app.querySelector('.screen--select');
    main?.classList.remove('theme--player', 'theme--developer', 'theme--both');
    main?.classList.add(`theme--${mode}`);
    cont.disabled = false;
    hint.textContent = `${MODES[mode].title} seçildi`;
    live.textContent = `${MODES[mode].title} seçildi. Devam etmek için Continue.`;
  }

  function onContinue() {
    if (!isMode(ui.selection)) return;
    state.mode = ui.selection;
    save();
    for (const key of MODES[state.mode].quizzes) cursor[key] = firstUnanswered(key);
    ui.lastProgress = progressPct();
    navigate(nextRoute(state.mode, state));
  }

  screen('select', { theme: ui.selection ?? '' },
    particles(8),
    topbar('#/', 'Ana sayfaya dön', h('span', { class: 'chip chip--muted' }, 'ADIM 1')),
    h('div', { class: 'select__intro' },
      h('p', { class: 'eyebrow' }, 'CHOOSE YOUR PATH'),
      h('h1', { class: 'select__title', id: 'select-title' }, 'Hangi kimliğini keşfetmek istersin?'),
      h('p', { class: 'select__lead' }, 'Seçimini istediğin zaman değiştirebilirsin; verdiğin cevaplar kaybolmaz.')),
    group,
    live,
    h('div', { class: 'bottom-bar' }, hint, cont));
}

// ---------- 3. quiz ----------
function motivation(step, total) {
  if (step === 1) return 'Your adventure begins!';
  if (step === total) return 'Final question!';
  if (step >= total - 1) return 'Almost there!';
  if (total > 7 && step === 8) return 'Level 2 unlocked!';
  return 'Leveling up...';
}

function progressPct() {
  const total = totalQuestions(state.mode);
  return total ? Math.round((answeredCount(state.mode, state) / total) * 100) : 0;
}

function renderQuiz(key, dir = 0) {
  const quiz = QUIZZES[key];
  const qs = quiz.questions;
  const i = Math.max(0, Math.min(cursor[key], qs.length - 1));
  cursor[key] = i;
  const qu = qs[i];
  const chosen = state[key][qu.id];
  const pos = overallStep(state.mode, key, i);
  const questionId = `q-${qu.id}`;
  const isLastOfMode = afterQuiz(state.mode, key) === '#/result' && i === qs.length - 1;
  const isLastOfQuiz = i === qs.length - 1;

  const options = qu.options.map((op, n) =>
    h('button', {
      class: `option${chosen === op.id ? ' is-selected' : ''}`,
      type: 'button', role: 'radio',
      'aria-checked': chosen === op.id ? 'true' : 'false',
      tabindex: (chosen ? chosen === op.id : n === 0) ? '0' : '-1',
      'data-option': op.id,
      onClick: () => choose(key, qu.id, op.id),
    },
    h('span', { class: 'option__key', 'aria-hidden': 'true' }, String.fromCharCode(65 + n)),
    h('span', { class: 'option__text' }, op.text),
    h('span', { class: 'option__tick', 'aria-hidden': 'true' })));
  const group = h('div', { class: 'options', role: 'radiogroup', 'aria-labelledby': questionId }, ...options);
  group.addEventListener('keydown', (e) => {
    const buttons = [...group.querySelectorAll('[role="radio"]')];
    const idx = buttons.indexOf(document.activeElement);
    const delta = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (delta && idx !== -1) {
      e.preventDefault();
      buttons[(idx + delta + buttons.length) % buttons.length].focus();
    }
  });

  const fill = h('span', { class: 'progress__fill' });
  fill.style.setProperty('--p', `${ui.lastProgress}%`);
  const pct = progressPct();
  const partLabel = pos.parts > 1 ? `BÖLÜM ${pos.part}/${pos.parts}` : null;

  const main = screen('quiz', { theme: key, enter: dir === 0, focus: dir === 0 },
    topbar('#/select', 'Kimlik seçimine dön',
      partLabel ? h('span', { class: 'chip chip--muted' }, partLabel) : null,
      h('span', { class: `chip chip--${key}` }, quiz.title)),
    h('div', { class: 'progress' },
      h('div', { class: 'progress__meta' },
        h('span', { class: 'progress__step' }, `SORU ${pos.step} / ${pos.total}`),
        h('span', { class: 'progress__msg' }, motivation(pos.step, pos.total))),
      h('div', {
        class: 'progress__track', role: 'progressbar', 'aria-label': `${MODES[state.mode].title} ilerleme`,
        'aria-valuemin': '0', 'aria-valuemax': String(pos.total), 'aria-valuenow': String(answeredCount(state.mode, state)),
        'aria-valuetext': `${answeredCount(state.mode, state)} / ${pos.total} cevaplandı`,
      }, fill, ...Array.from({ length: pos.total - 1 }, (_, n) => {
        const tick = h('span', { class: 'progress__tick' });
        tick.style.setProperty('--x', `${((n + 1) / pos.total) * 100}%`);
        return tick;
      }))),
    h('section', { class: `quiz__stage${dir ? (dir > 0 ? ' slide-in-next' : ' slide-in-prev') : ''}`, 'aria-live': 'off' },
      h('p', { class: 'quiz__subtitle' }, quiz.subtitle),
      h('h2', { class: 'quiz__question', id: questionId, tabindex: '-1' }, qu.text),
      group,
      h('p', { class: 'quiz__error', id: 'quiz-error', role: 'alert' })),
    h('nav', { class: 'bottom-bar bottom-bar--split', 'aria-label': 'Soru gezinmesi' },
      pixelButton('< BACK', { variant: 'ghost', action: 'back', onClick: () => goBack(key) }),
      pixelButton(isLastOfMode ? 'FINISH >' : (isLastOfQuiz ? 'NEXT LEVEL >' : 'NEXT >'), {
        action: 'next', onClick: () => advance(key),
      })));

  // animate the progress bar from where it was to where it is now
  // (a timer instead of rAF: rAF never fires in background tabs, which would leave the bar empty)
  setTimeout(() => fill.style.setProperty('--p', `${pct}%`), 30);
  ui.lastProgress = pct;
  if (dir !== 0) main.querySelector('.quiz__question')?.focus({ preventScroll: true });
  return main;
}

async function showQuestion(key, index, dir) {
  const stage = app.querySelector('.quiz__stage');
  await animateOut(stage, [
    { opacity: 1, transform: 'none' },
    { opacity: 0, transform: `translateX(${dir > 0 ? -24 : 24}px)` },
  ], 150);
  cursor[key] = index;
  renderQuiz(key, dir);
}

// Number keys 1-4 pick an answer anywhere on a quiz screen.
document.addEventListener('keydown', (e) => {
  const key = { '#/player': 'player', '#/developer': 'developer' }[location.hash];
  if (!key || e.ctrlKey || e.metaKey || e.altKey || e.target?.closest?.('input, textarea')) return;
  const num = Number.parseInt(e.key, 10);
  const qu = QUIZZES[key].questions[cursor[key]];
  if (qu && num >= 1 && num <= qu.options.length) {
    e.preventDefault();
    choose(key, qu.id, qu.options[num - 1].id);
  }
});

let autoTimer = 0;
function choose(key, qid, optionId) {
  const next = cleanAnswers(key, { ...state[key], [qid]: optionId }); // validate before accepting
  if (next[qid] !== optionId) return;
  const firstTime = !Object.hasOwn(state[key], qid);
  state[key] = next;
  save();

  // update the current screen in place so the selection animation can play
  for (const el of app.querySelectorAll('.option')) {
    const on = el.dataset.option === optionId;
    el.classList.toggle('is-selected', on);
    el.setAttribute('aria-checked', on ? 'true' : 'false');
    el.setAttribute('tabindex', on ? '0' : '-1');
    if (on) el.focus({ preventScroll: true });
  }
  const err = document.getElementById('quiz-error');
  if (err) err.textContent = '';
  const pct = progressPct();
  app.querySelector('.progress__fill')?.style.setProperty('--p', `${pct}%`);
  ui.lastProgress = pct;
  const track = app.querySelector('.progress__track');
  track?.setAttribute('aria-valuenow', String(answeredCount(state.mode, state)));

  // first answer to a question auto-advances (fast on mobile); changing an answer never does
  clearTimeout(autoTimer);
  const qs = QUIZZES[key].questions;
  if (firstTime && cursor[key] < qs.length - 1) {
    const at = cursor[key];
    autoTimer = setTimeout(() => {
      if (location.hash === `#/${key}` && cursor[key] === at) showQuestion(key, at + 1, 1);
    }, reducedMotion() ? 120 : 340);
  } else if (firstTime) {
    app.querySelector('[data-action="next"]')?.focus({ preventScroll: true });
  }
}

function goBack(key) {
  clearTimeout(autoTimer);
  const target = backTarget(state.mode, key, cursor[key]);
  if (target.route) {
    navigate(target.route);
  } else if (target.quiz === key) {
    showQuestion(key, target.index, -1);
  } else {
    cursor[target.quiz] = target.index;
    navigate(`#/${target.quiz}`);
  }
}

async function advance(key) {
  clearTimeout(autoTimer);
  const qs = QUIZZES[key].questions;
  const qu = qs[cursor[key]];
  if (!Object.hasOwn(state[key], qu.id)) {
    const err = document.getElementById('quiz-error');
    err.textContent = 'Devam etmek için bir seçenek seç.';
    const opts = app.querySelector('.options');
    opts?.classList.remove('shake');
    void opts?.offsetWidth; // restart the animation
    opts?.classList.add('shake');
    app.querySelector('[role="radio"][tabindex="0"]')?.focus();
    return;
  }
  if (cursor[key] < qs.length - 1) {
    showQuestion(key, cursor[key] + 1, 1);
    return;
  }
  if (!isQuizComplete(key, state[key])) {
    showQuestion(key, firstUnanswered(key), -1);
    return;
  }
  const next = afterQuiz(state.mode, key);
  if (next !== '#/result') {
    // celebrate only the first time part 1 is cleared, not when coming back to edit
    if (Object.keys(state.developer).length === 0) await levelComplete();
    cursor.developer = firstUnanswered('developer');
  }
  navigate(next);
}

async function levelComplete() {
  const fill = h('span', { class: 'loader__fill' });
  const overlay = h('div', { class: 'loader', role: 'status', 'aria-live': 'assertive' },
    h('p', { class: 'loader__title' }, 'LEVEL 1 COMPLETE!'),
    h('div', { class: 'loader__bar', 'aria-hidden': 'true' }, fill),
    h('p', { class: 'loader__text' }, 'Next: Developer Identity'));
  document.body.append(overlay);
  await wait(40);
  fill.classList.add('is-full');
  await wait(1000);
  overlay.remove();
}

// ---------- 4. result ----------
function statList(person) {
  return h('ul', { class: 'stats' }, ...person.stats.map(([name, value]) => {
    const bar = h('span', { class: 'stats__bar', 'aria-hidden': 'true' },
      ...Array.from({ length: 10 }, (_, n) => h('span', { class: `stats__seg${n < value ? ' is-on' : ''}` })));
    return h('li', { class: 'stats__row', 'aria-label': `${name}: ${value} / 10` },
      h('span', { class: 'stats__name', 'aria-hidden': 'true' }, name), bar,
      h('span', { class: 'stats__val', 'aria-hidden': 'true' }, String(value)));
  }));
}

function heroCard(kind, person, match, order) {
  const article = h('article', { class: `hero-card theme--${kind}`, 'aria-labelledby': `name-${kind}` },
    h('div', { class: 'hero-card__stage' },
      h('span', { class: 'sparkles', 'aria-hidden': 'true' }, ...Array.from({ length: 8 }, () => h('span', { class: 'sparkle' }))),
      spriteCanvas(person.id, 5, `${person.name} karakteri`, 'hero-card__sprite')),
    h('div', { class: 'hero-card__body' },
      h('p', { class: `chip chip--${kind} r-item` }, kind === 'player' ? 'PLAYER IDENTITY' : 'DEVELOPER IDENTITY'),
      h('h2', { class: 'hero-card__name r-item', id: `name-${kind}` }, person.name),
      h('p', { class: 'hero-card__tagline r-item' }, person.tagline),
      h('p', { class: 'hero-card__desc r-item' }, person.description),
      h('div', { class: 'r-item' }, statList(person)),
      h('p', { class: 'hero-card__match r-item' }, `MATCH ${match}%`)));
  article.style.setProperty('--o', String(order));
  return article;
}

function renderResult() {
  const data = resultsFor(state.mode, state);
  if (!data) {
    location.replace(nextRoute(state.mode, state));
    return;
  }
  const mode = state.mode;
  const p = data.player ? PLAYER_BY_ID[data.player] : null;
  const d = data.developer ? DEVELOPER_BY_ID[data.developer] : null;
  const names = [p?.name, d?.name].filter(Boolean).join(' ve ');
  const ua = navigator.userAgent;
  const inApp = isInAppBrowser(ua);
  const ios = isIOS(ua, navigator.maxTouchPoints);
  const shareMode = canShareFiles() ? 'share' : (canCopyImage() ? 'copy' : 'download');

  const status = h('p', { class: 'status', role: 'status', 'aria-live': 'polite' });
  const openImageBtn = h('button', { class: 'link-btn', type: 'button', hidden: true, 'data-action': 'open-image', onClick: () => openImage() },
    'Dosyayı göremiyor musun? Görseli aç');
  const preview = h('canvas', {
    class: 'card-preview', width: CARD_WIDTH, height: CARD_HEIGHT, role: 'img',
    'aria-label': `Wrapped kartı önizlemesi: ${names}`,
  });
  const nameInput = h('input', {
    id: 'player-name', class: 'px-input', type: 'text', maxlength: String(NAME_MAX_LENGTH * 2),
    autocomplete: 'off', spellcheck: 'false', placeholder: 'Anonim kalabilirsin', value: playerName,
    'aria-describedby': 'name-help', inputmode: 'text',
  });

  // ---- PNG cache: prepared ahead so Share can open the share sheet inside the tap (iOS needs that)
  let pngPromise = null;
  let pngName = null;
  const ensurePng = () => {
    if (!pngPromise || pngName !== playerName) {
      pngName = playerName;
      pngPromise = buildCardPng({ ...data, name: playerName });
      pngPromise.catch(() => { pngPromise = null; });
    }
    return pngPromise;
  };
  const drawPreview = () => {
    const ctx = preview.getContext('2d');
    if (ctx) renderCard(ctx, { ...data, name: playerName });
  };
  let t;
  nameInput.addEventListener('input', () => {
    playerName = sanitizeName(nameInput.value);
    clearTimeout(t);
    t = setTimeout(() => { drawPreview(); pngPromise = null; }, 140);
  });
  // keep the sticky action bar from covering the field while the mobile keyboard is open
  nameInput.addEventListener('focus', () => document.body.classList.add('is-typing'));
  nameInput.addEventListener('blur', () => document.body.classList.remove('is-typing'));

  const setBusy = (btn, on, label) => {
    for (const b of app.querySelectorAll('[data-action]')) b.disabled = on;
    if (!btn) return;
    btn.setAttribute('aria-busy', on ? 'true' : 'false');
    btn.classList.toggle('is-busy', on);
    const lbl = btn.querySelector('.px-btn__label');
    if (on) {
      btn.dataset.label = lbl.textContent;
      lbl.textContent = label;
    } else if (btn.dataset.label) lbl.textContent = btn.dataset.label;
  };

  const dialogImg = h('img', { class: 'image-dialog__img', alt: `Wrapped kartın: ${names}` });
  const dialog = h('dialog', { class: 'image-dialog', 'aria-labelledby': 'image-dialog-title' },
    h('p', { class: 'image-dialog__title', id: 'image-dialog-title' }, 'KARTIN HAZIR'),
    h('p', { class: 'image-dialog__help' }, ios
      ? 'Görsele basılı tut → "Fotoğraflar\'a Ekle" ya da "Görüntüyü Kaydet".'
      : 'Görsele basılı tut (ya da sağ tıkla) → "Resmi kaydet".'),
    dialogImg,
    pixelButton('KAPAT', { variant: 'ghost', onClick: () => dialog.close() }));
  let dialogUrl = null;
  dialog.addEventListener('close', () => {
    if (dialogUrl) URL.revokeObjectURL(dialogUrl);
    dialogUrl = null;
    dialogImg.removeAttribute('src');
  });
  async function openImage() {
    try {
      const png = await ensurePng();
      dialogUrl = URL.createObjectURL(png.blob);
      dialogImg.src = dialogUrl;
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
    } catch (err) {
      status.textContent = friendlyMessage(err);
    }
  }

  const dlBtn = pixelButton('DOWNLOAD', { size: 'lg', action: 'download', onClick: onDownload });
  const shareLabel = { share: 'SHARE', copy: 'COPY CARD', download: 'SHARE' }[shareMode];
  const shareBtn = pixelButton(shareLabel, { variant: 'secondary', size: 'lg', action: 'share', onClick: onShare });

  async function onDownload() {
    setBusy(dlBtn, true, 'HAZIRLANIYOR…');
    status.textContent = 'Kartın hazırlanıyor…';
    try {
      const png = await ensurePng();
      if (inApp || !supportsDownloadAttribute()) {
        status.textContent = 'Bu tarayıcı indirmeyi engelleyebilir — kartını açtık, basılı tutup kaydedebilirsin.';
        await openImage();
      } else {
        downloadBlob(png.blob, png.fileName);
        status.textContent = `İndirme başladı: ${png.fileName} (${png.width}×${png.height})`;
        openImageBtn.hidden = false;
      }
    } catch (err) {
      status.textContent = friendlyMessage(err);
    } finally {
      setBusy(dlBtn, false);
    }
  }

  async function onShare() {
    if (shareMode === 'copy') {
      setBusy(shareBtn, true, 'KOPYALANIYOR…');
      try {
        await copyImage(ensurePng().then((png) => png.blob));
        status.textContent = 'Kart panoya kopyalandı! Discord, X ya da WhatsApp Web\'e yapıştırabilirsin.';
      } catch {
        const png = await ensurePng().catch(() => null);
        if (png) {
          downloadBlob(png.blob, png.fileName);
          status.textContent = 'Panoya kopyalanamadı — kartını indirdik, istediğin yerde paylaşabilirsin.';
        } else status.textContent = friendlyMessage({ code: 'CLIPBOARD' });
      } finally {
        setBusy(shareBtn, false);
      }
      return;
    }
    if (shareMode === 'download') {
      await onDownload();
      status.textContent = `${status.textContent} Tarayıcın doğrudan paylaşımı desteklemiyor; indirilen kartı istediğin yerde paylaşabilirsin.`;
      return;
    }
    // Web Share: call share() as early as possible inside the tap
    setBusy(shareBtn, true, 'AÇILIYOR…');
    try {
      const png = await ensurePng();
      const res = await shareBlob(png.blob, png.fileName);
      status.textContent = res === 'shared' ? 'Paylaşıldı! GG.' : ''; // cancelling is not an error
    } catch (err) {
      status.textContent = err?.code === 'SHARE'
        ? 'Paylaşım ekranı açılamadı. Bir kez daha dokun ya da kartı indir.'
        : friendlyMessage(err);
    } finally {
      setBusy(shareBtn, false);
    }
  }

  const heroes = [];
  if (p) heroes.push(heroCard('player', p, data.playerMatch, 0));
  if (d) heroes.push(heroCard('developer', d, data.developerMatch, heroes.length));

  screen('result', { theme: mode },
    h('div', { class: 'reveal-dim', 'aria-hidden': 'true' }, h('span', {}, 'Calculating your identity...')),
    topbar('#/', 'Ana sayfaya dön', h('span', { class: `chip chip--${mode}` }, MODES[mode].title)),
    h('header', { class: 'result__head' },
      h('p', { class: 'eyebrow' }, 'QUEST COMPLETE'),
      h('h1', { class: 'result__title' }, mode === 'both' ? 'YOUR IDENTITIES' : 'YOUR IDENTITY')),
    h('section', { class: `heroes heroes--${heroes.length}`, 'aria-label': 'Sonuçların' }, ...heroes),
    h('section', { class: 'cardsec', 'aria-labelledby': 'cardsec-title' },
      h('h2', { class: 'cardsec__title', id: 'cardsec-title' }, 'YOUR WRAPPED CARD'),
      h('div', { class: 'cardsec__layout' },
        h('div', { class: 'card-frame' }, preview),
        h('div', { class: 'cardsec__panel' },
          h('label', { class: 'px-label', for: 'player-name' }, 'Karttaki ismin (isteğe bağlı)'),
          nameInput,
          h('p', { class: 'hint', id: 'name-help' },
            `En fazla ${NAME_MAX_LENGTH} karakter. Boş bırakırsan kart anonim olur; isim hiçbir yere kaydedilmez.`),
          h('div', { class: 'bottom-bar bottom-bar--split bottom-bar--result' }, dlBtn, shareBtn),
          status,
          openImageBtn,
          ios ? h('p', { class: 'hint' }, 'iPhone ipucu: Fotoğraflar\'a kaydetmek için SHARE → "Görüntüyü Kaydet".') : null,
          shareMode === 'copy' ? h('p', { class: 'hint' }, 'Bu cihazda SHARE yerine kart panoya kopyalanır.') : null,
          h('div', { class: 'secondary-actions' },
            pixelButton('CREATE AGAIN', { variant: 'ghost', action: 'again', onClick: () => { resetAll(); navigate('#/select'); } }),
            h('button', {
              class: 'link-btn', type: 'button', 'data-action': 'clear',
              onClick: () => { resetAll(); navigate('#/'); },
            }, 'Verilerimi sil ve çık'))))),
    dialog);

  // the reveal sequence is pure CSS; this guarantees the final state even if animations are paused
  setTimeout(() => app.querySelector('.screen--result')?.classList.add('reveal-done'), reducedMotion() ? 0 : 3200);
  waitForFonts().catch(() => {}).finally(() => {
    drawPreview();
    setTimeout(() => ensurePng().catch(() => {}), 400); // warm the cache for Share
  });
}

// ---------- router ----------
const ROUTES = {
  '': renderLanding,
  '#/': renderLanding,
  '#/select': renderSelect,
  '#/player': () => { cursor.player = Math.min(cursor.player, firstUnanswered('player')); renderQuiz('player'); },
  '#/developer': () => { cursor.developer = Math.min(cursor.developer, firstUnanswered('developer')); renderQuiz('developer'); },
  '#/result': renderResult,
};

function route() {
  clearTimeout(autoTimer);
  document.body.classList.remove('is-typing');
  const hash = location.hash;
  const handler = Object.hasOwn(ROUTES, hash) ? ROUTES[hash] : null;
  if (!handler) {
    location.replace('#/'); // unknown or malformed URL → landing
    return;
  }
  const redirect = guardRoute(hash, state.mode, state);
  if (redirect) {
    location.replace(redirect);
    return;
  }
  if (hash === '#/select') ui.selection = state.mode ?? ui.selection;
  try {
    handler();
  } catch {
    // never show internals; fall back to a clean state
    resetAll();
    screen('error', {},
      h('h1', { class: 'result__title' }, 'GAME OVER?'),
      h('p', { class: 'hint' }, 'Beklenmedik bir hata oldu. Kayıtlı ilerleme temizlendi.'),
      pixelButton('RESTART', { onClick: () => navigate('#/') }));
  }
}

// Clickjacking defence for static hosts that ignore _headers (frame-ancestors can't be set from a <meta> tag):
// inside any frame the app refuses to render anything clickable.
let framed = true;
try {
  framed = window.top !== window.self;
} catch {
  framed = true;
}
if (framed) {
  clear(app);
  app.append(h('p', { class: 'noscript' }, 'DevQuest Wrapped güvenlik nedeniyle başka bir sayfanın içinde açılamaz.'));
} else {
  window.addEventListener('hashchange', route);
  route();
}
