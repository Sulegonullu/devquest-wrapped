// App shell: hash router + screens (landing, quiz, reveal, result).
// All rendering goes through dom.js (textContent only). Results are always recomputed from answers.

import { h, clear } from './dom.js';
import { QUIZZES } from './questions.js';
import { PLAYER_BY_ID, DEVELOPER_BY_ID } from './personalities.js';
import { scoreQuiz, isQuizComplete } from './scoring.js';
import { createStore, emptyState, cleanAnswers } from './storage.js';
import { drawSprite, SPRITE_SIZE } from './sprites.js';
import { renderCard, CARD_WIDTH, CARD_HEIGHT } from './card.js';
import { sanitizeName, NAME_MAX_LENGTH } from './sanitize.js';
import {
  buildCardPng, downloadBlob, canShareFiles, shareBlob, friendlyMessage, waitForFonts,
} from './export.js';

const app = document.getElementById('app');
const store = createStore(safeSessionStorage());
let state = store.load();
let playerName = ''; // memory only — never stored
const cursor = { player: 0, developer: 0 };
const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const wait = (ms) => new Promise((r) => setTimeout(r, reducedMotion() ? Math.min(ms, 150) : ms));

function safeSessionStorage() {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

// ---------- helpers ----------
function spriteCanvas(id, scale, label) {
  const c = h('canvas', {
    class: 'sprite', width: SPRITE_SIZE * scale, height: SPRITE_SIZE * scale, role: 'img', 'aria-label': label,
  });
  const ctx = c.getContext('2d');
  if (ctx) drawSprite(ctx, id, 0, 0, scale);
  else c.append(document.createTextNode(label));
  return c;
}

function pixelButton(label, opts = {}) {
  const { variant = 'primary', onClick, disabled, action, type = 'button' } = opts;
  // Press Start 2P draws "İ" like "i" — Turkish labels use Pixelify Sans instead.
  const tr = /[çğıİöşüÇĞÖŞÜ]/.test(label) ? ' px-btn--tr' : '';
  return h('button', { class: `px-btn px-btn--${variant}${tr}`, type, onClick, disabled, 'data-action': action }, label);
}

function screen(name, ...children) {
  const main = h('main', { class: `screen screen--${name}`, id: 'main', tabindex: '-1' }, ...children);
  clear(app);
  app.append(main);
  main.focus({ preventScroll: true });
  window.scrollTo(0, 0);
  return main;
}

function firstUnanswered(key) {
  const qs = QUIZZES[key].questions;
  const idx = qs.findIndex((qu) => !Object.hasOwn(state[key], qu.id));
  return idx === -1 ? qs.length - 1 : idx;
}

function nextRoute() {
  if (!isQuizComplete('player', state.player)) return '#/player';
  if (!isQuizComplete('developer', state.developer)) return '#/developer';
  return '#/result';
}

function results() {
  if (!isQuizComplete('player', state.player) || !isQuizComplete('developer', state.developer)) return null;
  const p = scoreQuiz('player', state.player);
  const d = scoreQuiz('developer', state.developer);
  return { player: p.winner, developer: d.winner, playerMatch: p.match, developerMatch: d.match };
}

function resetAll() {
  state = emptyState();
  cursor.player = 0;
  cursor.developer = 0;
  playerName = '';
  store.clear();
}

// ---------- landing ----------
function renderLanding() {
  const hasProgress = Object.keys(state.player).length + Object.keys(state.developer).length > 0;
  screen('landing',
    h('div', { class: 'landing__sky', 'aria-hidden': 'true' },
      h('span', { class: 'deco deco--coin' }), h('span', { class: 'deco deco--star' }),
      h('span', { class: 'deco deco--heart' }), h('span', { class: 'deco deco--gem' })),
    h('header', { class: 'landing__head' },
      h('p', { class: 'eyebrow' }, 'DEVQUEST PRESENTS'),
      h('h1', { class: 'logo' }, h('span', { class: 'logo__top' }, 'WRAPPED'), h('span', { class: 'logo__year' }, '2026')),
      h('p', { class: 'slogan' }, 'YOUR GAME. YOUR IDENTITY.')),
    h('div', { class: 'hero', role: 'group', 'aria-label': 'Oyuncu ve geliştirici karakterleri' },
      h('figure', { class: 'hero__char hero__char--player' },
        spriteCanvas('explorer', 6, 'Pixel art oyuncu karakteri'),
        h('figcaption', {}, 'PLAYER')),
      h('div', { class: 'hero__vs', 'aria-hidden': 'true' }, '+'),
      h('figure', { class: 'hero__char hero__char--dev' },
        spriteCanvas('wizard', 6, 'Pixel art oyun geliştirici karakteri'),
        h('figcaption', {}, 'DEVELOPER'))),
    h('section', { class: 'landing__cta' },
      h('p', { class: 'question' }, 'Bu yıl oyun dünyasında kimdin?'),
      h('p', { class: 'hint' }, '2 kısa test · 14 soru · yaklaşık 3 dakika. Hesap yok, e-posta yok — cevapların tarayıcından çıkmaz.'),
      pixelButton(hasProgress ? 'CONTINUE YOUR JOURNEY' : 'START YOUR JOURNEY', {
        variant: 'primary', action: 'start', onClick: () => { location.hash = nextRoute(); },
      }),
      hasProgress
        ? pixelButton('YENİDEN BAŞLA', { variant: 'ghost', action: 'restart', onClick: () => { resetAll(); location.hash = '#/player'; } })
        : null),
    h('div', { class: 'ground', 'aria-hidden': 'true' }));
}

// ---------- quiz ----------
function motivation(i, total) {
  if (i === 0) return 'Your adventure begins!';
  if (i >= total - 1) return 'Final question!';
  if (i >= total - 2) return 'Almost there!';
  return 'Leveling up...';
}

function renderQuiz(key) {
  const quiz = QUIZZES[key];
  const qs = quiz.questions;
  const i = Math.max(0, Math.min(cursor[key], qs.length - 1));
  cursor[key] = i;
  const qu = qs[i];
  const chosen = state[key][qu.id];
  const answeredCount = Object.keys(state[key]).length;
  const stepLabel = `Soru ${i + 1} / ${qs.length}`;
  const questionId = `q-${qu.id}`;

  const options = qu.options.map((op, n) =>
    h('button', {
      class: `option${chosen === op.id ? ' is-selected' : ''}`,
      type: 'button',
      role: 'radio',
      'aria-checked': chosen === op.id ? 'true' : 'false',
      tabindex: (chosen ? chosen === op.id : n === 0) ? '0' : '-1',
      'data-option': op.id,
      onClick: () => choose(key, qu.id, op.id),
    },
    h('span', { class: 'option__key', 'aria-hidden': 'true' }, String.fromCharCode(65 + n)),
    h('span', { class: 'option__text' }, op.text)));

  const group = h('div', { class: 'options', role: 'radiogroup', 'aria-labelledby': questionId }, ...options);
  group.addEventListener('keydown', (e) => onOptionKeys(e, group, key, qu));

  const isLast = i === qs.length - 1;
  screen('quiz',
    h('header', { class: 'quiz__head' },
      h('a', { class: 'quiz__home', href: '#/', 'aria-label': 'Ana sayfaya dön' }, '< DEVQUEST'),
      h('p', { class: 'quiz__title' }, quiz.title, h('span', { class: 'quiz__subtitle' }, quiz.subtitle))),
    h('div', {
      class: 'progress', role: 'progressbar', 'aria-label': `${quiz.title} ilerleme`,
      'aria-valuemin': '0', 'aria-valuemax': String(qs.length), 'aria-valuenow': String(answeredCount),
      'aria-valuetext': `${answeredCount} / ${qs.length} cevaplandı`,
    }, ...qs.map((q2, n) => h('span', {
      class: `progress__seg${Object.hasOwn(state[key], q2.id) ? ' is-done' : ''}${n === i ? ' is-current' : ''}`,
    }))),
    h('div', { class: 'quiz__meta' },
      h('span', { class: 'quiz__step' }, stepLabel),
      h('span', { class: 'quiz__motivation', 'aria-live': 'polite' }, motivation(i, qs.length))),
    h('section', { class: `quiz__card quiz__card--${key}` },
      h('h2', { class: 'quiz__question', id: questionId }, qu.text),
      group),
    h('p', { class: 'quiz__error', id: 'quiz-error', role: 'alert' }),
    h('nav', { class: 'quiz__nav', 'aria-label': 'Soru gezinmesi' },
      pixelButton('< GERİ', {
        variant: 'ghost', action: 'back', disabled: i === 0,
        onClick: () => { cursor[key] = i - 1; renderQuiz(key); },
      }),
      pixelButton(isLast ? 'TAMAMLA >' : 'İLERİ >', {
        variant: 'primary', action: 'next', onClick: () => advance(key),
      })));
}

function onOptionKeys(e, group, key, qu) {
  const buttons = [...group.querySelectorAll('[role="radio"]')];
  const idx = buttons.indexOf(document.activeElement);
  const delta = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
  if (delta && idx !== -1) {
    e.preventDefault();
    buttons[(idx + delta + buttons.length) % buttons.length].focus();
  }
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

let choosing = false;
async function choose(key, qid, optionId) {
  if (choosing) return;
  // validate against the real question list before accepting the answer
  const next = cleanAnswers(key, { ...state[key], [qid]: optionId });
  if (next[qid] !== optionId) return;
  state[key] = next;
  store.save(state);
  choosing = true;
  renderQuiz(key);
  const selected = app.querySelector(`[data-option="${CSS.escape(optionId)}"]`);
  selected?.focus({ preventScroll: true });
  await wait(380); // let the selection animation play
  choosing = false;
  if (location.hash !== `#/${key}`) return;
  const qs = QUIZZES[key].questions;
  if (cursor[key] < qs.length - 1) {
    cursor[key] += 1;
    renderQuiz(key);
  }
}

async function advance(key) {
  const qs = QUIZZES[key].questions;
  const qu = qs[cursor[key]];
  if (!Object.hasOwn(state[key], qu.id)) {
    const err = document.getElementById('quiz-error');
    err.textContent = 'Devam etmek için bir seçenek seç.';
    app.querySelector('.options')?.classList.add('shake');
    app.querySelector('[role="radio"][tabindex="0"]')?.focus();
    return;
  }
  if (cursor[key] < qs.length - 1) {
    cursor[key] += 1;
    renderQuiz(key);
    return;
  }
  if (!isQuizComplete(key, state[key])) {
    cursor[key] = firstUnanswered(key);
    renderQuiz(key);
    return;
  }
  await playCompletion(key);
  location.hash = key === 'player' ? '#/reveal/player' : (isQuizComplete('player', state.player) ? '#/result' : '#/player');
}

async function playCompletion(key) {
  const fill = h('span', { class: 'loader__fill' });
  const overlay = h('div', { class: 'loader', role: 'status', 'aria-live': 'assertive' },
    h('p', { class: 'loader__title' }, key === 'player' ? 'LEVEL 1 COMPLETE!' : 'LEVEL 2 COMPLETE!'),
    h('div', { class: 'loader__bar', 'aria-hidden': 'true' }, fill),
    h('p', { class: 'loader__text' }, 'Calculating your identity...'));
  document.body.append(overlay);
  await wait(60);
  fill.classList.add('is-full');
  await wait(1100);
  overlay.remove();
}

// ---------- reveal (after the player quiz) ----------
function renderReveal() {
  if (!isQuizComplete('player', state.player)) {
    location.replace('#/player');
    return;
  }
  const { winner } = scoreQuiz('player', state.player);
  const p = PLAYER_BY_ID[winner];
  const main = screen('reveal',
    h('p', { class: 'eyebrow' }, 'PLAYER IDENTITY UNLOCKED'),
    h('div', { class: 'reveal__card', 'data-quiz': 'player' },
      h('div', { class: 'reveal__stage' }, spriteCanvas(p.id, 6, `${p.name} karakteri`)),
      h('h1', { class: 'reveal__name' }, p.name),
      h('p', { class: 'reveal__tagline' }, p.tagline),
      h('p', { class: 'reveal__desc' }, p.description)),
    h('p', { class: 'hint' }, 'Sırada geliştirici kimliğin var. Hiç oyun geliştirmediysen de içgüdülerine göre cevapla!'),
    h('div', { class: 'actions' },
      pixelButton('DEVELOPER IDENTITY >', { variant: 'primary', action: 'to-developer', onClick: () => { location.hash = '#/developer'; } }),
      pixelButton('< CEVAPLARI DÜZENLE', { variant: 'ghost', action: 'edit-player', onClick: () => { cursor.player = 0; location.hash = '#/player'; } })));
  main.style.setProperty('--accent', p.accent);
}

// ---------- result ----------
function renderResult() {
  const data = results();
  if (!data) {
    location.replace(nextRoute());
    return;
  }
  const p = PLAYER_BY_ID[data.player];
  const d = DEVELOPER_BY_ID[data.developer];
  const status = h('p', { class: 'status', role: 'status', 'aria-live': 'polite' });
  const preview = h('canvas', {
    class: 'card-preview', width: CARD_WIDTH, height: CARD_HEIGHT, role: 'img',
    'aria-label': `Sonuç kartı: Player identity ${p.name}, Developer identity ${d.name}`,
  });
  const nameInput = h('input', {
    id: 'player-name', class: 'px-input', type: 'text', maxlength: String(NAME_MAX_LENGTH * 2),
    autocomplete: 'off', spellcheck: 'false', placeholder: 'Anonim kalabilirsin', value: playerName,
    'aria-describedby': 'name-help',
  });
  const busy = (on) => app.querySelectorAll('[data-action]').forEach((b) => { b.disabled = on; });
  const drawPreview = () => {
    const ctx = preview.getContext('2d');
    if (ctx) renderCard(ctx, { ...data, name: playerName });
  };
  let t;
  nameInput.addEventListener('input', () => {
    playerName = sanitizeName(nameInput.value);
    clearTimeout(t);
    t = setTimeout(drawPreview, 120);
  });

  const onDownload = async () => {
    busy(true);
    status.textContent = 'Kartın hazırlanıyor...';
    try {
      const png = await buildCardPng({ ...data, name: playerName });
      downloadBlob(png.blob, png.fileName);
      status.textContent = `İndirildi: ${png.fileName} (${png.width}×${png.height})`;
    } catch (err) {
      status.textContent = friendlyMessage(err);
    } finally {
      busy(false);
    }
  };
  const onShare = async () => {
    busy(true);
    status.textContent = 'Kartın hazırlanıyor...';
    try {
      const png = await buildCardPng({ ...data, name: playerName });
      if (canShareFiles()) {
        const res = await shareBlob(png.blob, png.fileName);
        status.textContent = res === 'shared' ? 'Paylaşıldı! GG.' : 'Paylaşım iptal edildi.';
      } else {
        downloadBlob(png.blob, png.fileName);
        status.textContent = 'Tarayıcın doğrudan paylaşımı desteklemiyor — kartını indirdik, istediğin yerde paylaşabilirsin.';
      }
    } catch (err) {
      status.textContent = friendlyMessage(err);
    } finally {
      busy(false);
    }
  };

  screen('result',
    h('header', { class: 'result__head' },
      h('a', { class: 'quiz__home', href: '#/', 'aria-label': 'Ana sayfaya dön' }, '< DEVQUEST'),
      h('p', { class: 'eyebrow' }, 'QUEST COMPLETE'),
      h('h1', { class: 'result__title' }, 'YOUR WRAPPED 2026')),
    h('div', { class: 'result__layout' },
      h('div', { class: 'card-frame' }, preview),
      h('div', { class: 'result__panel' },
        h('ul', { class: 'identity-list' },
          h('li', { class: 'identity', 'data-quiz': 'player' },
            spriteCanvas(p.id, 2, p.name),
            h('span', {}, h('small', {}, 'PLAYER'), p.name)),
          h('li', { class: 'identity', 'data-quiz': 'developer' },
            spriteCanvas(d.id, 2, d.name),
            h('span', {}, h('small', {}, 'DEVELOPER'), d.name))),
        h('label', { class: 'px-label', for: 'player-name' }, 'KARTTAKİ İSMİN (İSTEĞE BAĞLI)'),
        nameInput,
        h('p', { class: 'hint', id: 'name-help' }, `En fazla ${NAME_MAX_LENGTH} karakter: harf, rakam, boşluk, _ . -  Boş bırakırsan kart anonim olur. İsim hiçbir yere kaydedilmez.`),
        h('div', { class: 'actions actions--stack' },
          pixelButton('DOWNLOAD YOUR WRAPPED', { variant: 'primary', action: 'download', onClick: onDownload }),
          pixelButton('SHARE YOUR IDENTITY', { variant: 'secondary', action: 'share', onClick: onShare }),
          pixelButton('CREATE AGAIN', {
            variant: 'ghost', action: 'again', onClick: () => { resetAll(); location.hash = '#/player'; },
          })),
        status,
        h('button', {
          class: 'link-btn', type: 'button', 'data-action': 'clear',
          onClick: () => { resetAll(); location.hash = '#/'; },
        }, 'Verilerimi sil ve çık'))));

  // draw the preview once fonts are ready so it matches the exported PNG
  waitForFonts().catch(() => {}).finally(drawPreview);
}

// ---------- router ----------
const ROUTES = {
  '': renderLanding,
  '#/': renderLanding,
  '#/player': () => { cursor.player = Math.min(cursor.player, firstUnanswered('player')); renderQuiz('player'); },
  '#/developer': () => { cursor.developer = Math.min(cursor.developer, firstUnanswered('developer')); renderQuiz('developer'); },
  '#/reveal/player': renderReveal,
  '#/result': renderResult,
};

function route() {
  const hash = location.hash;
  const handler = Object.hasOwn(ROUTES, hash) ? ROUTES[hash] : null;
  if (!handler) {
    location.replace('#/'); // unknown or malformed URL → landing
    return;
  }
  try {
    handler();
  } catch {
    // never show internals; fall back to a clean state
    resetAll();
    screen('error',
      h('h1', { class: 'reveal__name' }, 'GAME OVER?'),
      h('p', { class: 'hint' }, 'Beklenmedik bir hata oldu. Kayıtlı ilerleme temizlendi.'),
      pixelButton('RESTART', { variant: 'primary', onClick: () => { location.hash = '#/'; } }));
  }
}

window.addEventListener('hashchange', route);
route();
