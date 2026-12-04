// The shareable result card: a dedicated 1080x1920 design drawn on a <canvas>, not a screenshot of the UI.
// layoutCard() is pure (text measurement is injected) so overlap rules can be unit-tested in Node.
// renderCard() only needs a CanvasRenderingContext2D.

import { PLAYER_BY_ID, DEVELOPER_BY_ID } from './personalities.js';
import { drawSprite, SPRITE_SIZE } from './sprites.js';
import { sanitizeName, upperTR } from './sanitize.js';

export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1920;

export const FONTS = Object.freeze({
  pixel: '"Press Start 2P", monospace',
  pixelSans: '"Pixelify Sans", "Press Start 2P", monospace',
  terminal: 'VT323, monospace',
  body: 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
});

export const COLORS = Object.freeze({
  bg: '#121212',
  bg2: '#1B1B1B',
  green: '#C7F36B',
  purple: '#9B72CF',
  orange: '#FF9F43',
  turquoise: '#42D6C5',
  white: '#F5F5F5',
  muted: '#A9A9B8',
  ink: '#121212',
});

const FRAME = 40; // outer frame inset
const PANEL_X = 72;
const PANEL_W = CARD_WIDTH - PANEL_X * 2;
const SECTION_H = 676; // combined card: two stacked sections
const SECTIONS_TOP = [324, 1036];
const STAGE = 320; // sprite stage size (40px grid * 8)
const SINGLE_TOP = 330; // single card: one tall hero section
const SINGLE_H = 1376;
const SINGLE_STAGE = 480; // 40px grid * 12

// ---------- text helpers (pure) ----------
const font = (size, family, weight = '') => `${weight ? weight + ' ' : ''}${size}px ${family}`;

/** Greedy word wrap; words wider than the line are broken by characters. */
export function wrapLines(text, maxWidth, measure, fontSpec) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  const push = (w) => {
    const candidate = line ? `${line} ${w}` : w;
    if (measure(candidate, fontSpec) <= maxWidth) {
      line = candidate;
      return;
    }
    if (line) lines.push(line);
    if (measure(w, fontSpec) <= maxWidth) {
      line = w;
      return;
    }
    let chunk = '';
    for (const ch of Array.from(w)) {
      if (measure(chunk + ch, fontSpec) > maxWidth && chunk) {
        lines.push(chunk);
        chunk = ch;
      } else chunk += ch;
    }
    line = chunk;
  };
  words.forEach(push);
  if (line) lines.push(line);
  return lines;
}

/**
 * Finds the largest font size (maxSize → minSize, step 2) at which `text` fits in the box.
 * If nothing fits, uses minSize and truncates the last allowed line with an ellipsis.
 */
export function fitText(text, { family, weight, maxSize, minSize, width, height, lineHeight = 1.25, maxLines = 99 }, measure) {
  for (let size = maxSize; size >= minSize; size -= 2) {
    const spec = font(size, family, weight);
    const lines = wrapLines(text, width, measure, spec);
    const lh = Math.round(size * lineHeight);
    if (lines.length <= maxLines && lines.length * lh <= height) return { size, lines, lineHeight: lh, font: spec };
  }
  const size = minSize;
  const spec = font(size, family, weight);
  const lh = Math.round(size * lineHeight);
  const fitLines = Math.max(1, Math.min(maxLines, Math.floor(height / lh)));
  let lines = wrapLines(text, width, measure, spec);
  if (lines.length > fitLines) {
    lines = lines.slice(0, fitLines);
    let last = lines[fitLines - 1];
    while (last.length > 1 && measure(`${last}…`, spec) > width) last = last.slice(0, -1);
    lines[fitLines - 1] = `${last.trimEnd()}…`;
  }
  return { size, lines, lineHeight: lh, font: spec };
}

function textOp(fit, x, y, color, align = 'left', width, role) {
  const h = fit.lines.length * fit.lineHeight;
  const bx = align === 'center' ? x - width / 2 : x;
  return { type: 'text', role, lines: fit.lines, font: fit.font, lineHeight: fit.lineHeight, x, y, color, align,
    box: { x: bx, y, w: width, h } };
}

// ---------- layout (pure) ----------
const clampPct = (n) => (Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : 0);

function tagOp(kind, person, left, top, measure) {
  const tagText = kind === 'player' ? 'PLAYER IDENTITY' : 'DEVELOPER IDENTITY';
  const tagFont = font(22, FONTS.pixel);
  const tagW = Math.ceil(measure(tagText, tagFont)) + 40;
  return { type: 'tag', text: tagText, font: tagFont, x: left, y: top - 24, w: tagW, h: 48,
    bg: person.accent, color: COLORS.ink, box: { x: left, y: top - 24, w: tagW, h: 48 } };
}

function statOps(person, x, y, width, barH, measure, labelSize = 30) {
  const ops = [];
  const gap = 28;
  const statW = Math.floor((width - gap * 2) / 3);
  person.stats.forEach(([statName, value], i) => {
    const sx = x + i * (statW + gap);
    const lbl = fitText(upperTR(statName), { family: FONTS.terminal, maxSize: labelSize, minSize: 20, width: statW, height: labelSize, lineHeight: 1, maxLines: 1 }, measure);
    ops.push(textOp(lbl, sx, y, COLORS.muted, 'left', statW, 'stat-label'));
    ops.push({ type: 'bar', x: sx, y: y + labelSize + 10, w: statW, h: barH, value, max: 10, color: person.accent,
      box: { x: sx, y: y + labelSize + 10, w: statW, h: barH } });
  });
  return ops;
}

const classLabelFor = (kind, match) => `${kind === 'player' ? 'CLASS' : 'ROLE'} · MATCH ${match}%`;

/** Half-height section used on the combined (Both) card. */
function sectionLayout(kind, person, match, top, measure) {
  const ops = [];
  const isPlayer = kind === 'player';
  const left = PANEL_X;
  const inner = 40;
  ops.push({ type: 'panel', x: left, y: top, w: PANEL_W, h: SECTION_H, accent: person.accent, accent2: person.accent2, kind });
  ops.push(tagOp(kind, person, left + inner, top, measure));

  // sprite stage — player on the left, developer on the right (mirrored composition)
  const stageX = isPlayer ? left + inner : left + PANEL_W - inner - STAGE;
  const stageY = top + 52;
  ops.push({ type: 'stage', x: stageX, y: stageY, size: STAGE, id: person.id, accent: person.accent, kind,
    box: { x: stageX, y: stageY, w: STAGE, h: STAGE } });

  // text column next to the stage
  const colX = isPlayer ? stageX + STAGE + 36 : left + inner;
  const colW = PANEL_W - inner * 2 - STAGE - 36;
  const label = fitText(classLabelFor(kind, match), { family: FONTS.terminal, maxSize: 34, minSize: 26, width: colW, height: 34, lineHeight: 1, maxLines: 1 }, measure);
  ops.push(textOp(label, colX, top + 58, COLORS.muted, 'left', colW, 'label'));

  const name = fitText(person.name, { family: FONTS.pixel, maxSize: 44, minSize: 26, width: colW, height: 150, lineHeight: 1.3, maxLines: 3 }, measure);
  ops.push(textOp(name, colX, top + 104, COLORS.white, 'left', colW, 'name'));

  const tagline = fitText(person.tagline, { family: FONTS.terminal, maxSize: 40, minSize: 30, width: colW, height: 112, lineHeight: 1.1, maxLines: 3 }, measure);
  ops.push(textOp(tagline, colX, top + 262, person.accent, 'left', colW, 'tagline'));

  // description, full width
  const descW = PANEL_W - inner * 2;
  const desc = fitText(person.description, { family: FONTS.body, maxSize: 30, minSize: 22, width: descW, height: 160, lineHeight: 1.35, maxLines: 4 }, measure);
  ops.push(textOp(desc, left + inner, top + 400, COLORS.white, 'left', descW, 'description'));

  ops.push(...statOps(person, left + inner, top + 576, descW, 36, measure));
  return ops;
}

/** Full-height hero section used on single-identity cards (Player only / Developer only). */
function singleLayout(kind, person, match, measure) {
  const ops = [];
  const top = SINGLE_TOP;
  const left = PANEL_X;
  const inner = 48;
  const cx = CARD_WIDTH / 2;
  const colW = PANEL_W - inner * 2;
  ops.push({ type: 'panel', x: left, y: top, w: PANEL_W, h: SINGLE_H, accent: person.accent, accent2: person.accent2, kind });
  ops.push(tagOp(kind, person, left + inner, top, measure));

  const stageX = (CARD_WIDTH - SINGLE_STAGE) / 2;
  const stageY = top + 64;
  ops.push({ type: 'stage', x: stageX, y: stageY, size: SINGLE_STAGE, id: person.id, accent: person.accent, kind,
    box: { x: stageX, y: stageY, w: SINGLE_STAGE, h: SINGLE_STAGE } });

  const label = fitText(classLabelFor(kind, match), { family: FONTS.terminal, maxSize: 38, minSize: 28, width: colW, height: 38, lineHeight: 1, maxLines: 1 }, measure);
  ops.push(textOp(label, cx, top + 580, COLORS.muted, 'center', colW, 'label'));
  const name = fitText(person.name, { family: FONTS.pixel, maxSize: 58, minSize: 32, width: colW, height: 156, lineHeight: 1.3, maxLines: 2 }, measure);
  ops.push(textOp(name, cx, top + 634, COLORS.white, 'center', colW, 'name'));
  const tagline = fitText(person.tagline, { family: FONTS.terminal, maxSize: 48, minSize: 32, width: colW, height: 106, lineHeight: 1.1, maxLines: 2 }, measure);
  ops.push(textOp(tagline, cx, top + 804, person.accent, 'center', colW, 'tagline'));
  const desc = fitText(person.description, { family: FONTS.body, maxSize: 34, minSize: 24, width: colW, height: 230, lineHeight: 1.4, maxLines: 5 }, measure);
  ops.push(textOp(desc, cx, top + 934, COLORS.white, 'center', colW, 'description'));
  ops.push({ type: 'divider', x: left + inner, y: top + 1196, w: colW, color: person.accent2 });
  ops.push(...statOps(person, left + inner, top + 1226, colW, 44, measure, 32));
  return ops;
}

/** Returns 'player' | 'developer' | 'both' for valid card data; throws otherwise. */
export function cardKind(data) {
  const has = (k) => data && Object.hasOwn(data, k) && data[k] !== undefined;
  const okP = !has('player') || Object.hasOwn(PLAYER_BY_ID, data.player);
  const okD = !has('developer') || Object.hasOwn(DEVELOPER_BY_ID, data.developer);
  if (!data || typeof data !== 'object' || !okP || !okD || (!has('player') && !has('developer'))) {
    throw new Error('INVALID_CARD_DATA');
  }
  if (has('player') && has('developer')) return 'both';
  return has('player') ? 'player' : 'developer';
}

/**
 * Computes every drawing operation of the card. Three card types:
 *   { player }               → single player card
 *   { developer }            → single developer card
 *   { player, developer }    → combined card
 * @param {{ player?: string, developer?: string, playerMatch?: number, developerMatch?: number, name?: string }} data
 * @param {(text: string, font: string) => number} measure
 */
export function layoutCard(data, measure) {
  const kind = cardKind(data);
  const player = kind !== 'developer' ? PLAYER_BY_ID[data.player] : null;
  const developer = kind !== 'player' ? DEVELOPER_BY_ID[data.developer] : null;
  const first = player ?? developer;
  const second = developer ?? player;
  const name = sanitizeName(data.name ?? '');
  const ops = [{ type: 'background', seed: `${player?.id ?? '-'}|${developer?.id ?? '-'}`, accentA: first.accent, accentB: second.accent }];
  ops.push({ type: 'frame', inset: FRAME, colorA: first.accent, colorB: kind === 'both' ? second.accent : first.accent2 });

  const cx = CARD_WIDTH / 2;
  const headW = CARD_WIDTH - 2 * (FRAME + 40);
  const pre = fitText('DEVQUEST PRESENTS', { family: FONTS.pixel, maxSize: 26, minSize: 18, width: headW, height: 30, maxLines: 1, lineHeight: 1 }, measure);
  ops.push(textOp(pre, cx, 96, COLORS.green, 'center', headW, 'header'));
  const title = fitText('WRAPPED 2026', { family: FONTS.pixel, maxSize: 76, minSize: 48, width: headW, height: 80, maxLines: 1, lineHeight: 1 }, measure);
  ops.push({ ...textOp(title, cx, 146, COLORS.white, 'center', headW, 'title'), shadow: COLORS.orange });
  const who = name ? `LV.26 · ${upperTR(name)}` : 'LV.26 · ANONİM MACERACI';
  const whoFit = fitText(who, { family: FONTS.terminal, maxSize: 44, minSize: 30, width: headW, height: 44, maxLines: 1, lineHeight: 1 }, measure);
  ops.push(textOp(whoFit, cx, 248, COLORS.turquoise, 'center', headW, 'player-name'));

  if (kind === 'both') {
    ops.push(...sectionLayout('player', player, clampPct(data.playerMatch), SECTIONS_TOP[0], measure));
    ops.push(...sectionLayout('developer', developer, clampPct(data.developerMatch), SECTIONS_TOP[1], measure));
  } else {
    ops.push(...singleLayout(kind, first, clampPct(kind === 'player' ? data.playerMatch : data.developerMatch), measure));
  }

  const slogan = fitText('PLAY. CREATE. REPEAT.', { family: FONTS.pixel, maxSize: 28, minSize: 20, width: headW, height: 28, maxLines: 1, lineHeight: 1 }, measure);
  ops.push(textOp(slogan, cx, 1746, COLORS.green, 'center', headW, 'slogan'));
  const brand = fitText('DEVQUEST', { family: FONTS.pixelSans, weight: '700', maxSize: 40, minSize: 30, width: headW, height: 40, maxLines: 1, lineHeight: 1 }, measure);
  ops.push(textOp(brand, cx, 1790, COLORS.white, 'center', headW, 'brand'));
  const community = fitText('OYUN GELİŞTİRME TOPLULUĞU', { family: FONTS.terminal, maxSize: 30, minSize: 22, width: headW, height: 30, maxLines: 1, lineHeight: 1 }, measure);
  ops.push(textOp(community, cx, 1838, COLORS.muted, 'center', headW, 'community'));
  return ops;
}

// ---------- rendering ----------
function seededRandom(seed) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

function drawBackground(ctx, op) {
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
  // faint pixel grid
  ctx.fillStyle = 'rgba(245,245,245,0.025)';
  for (let x = 0; x < CARD_WIDTH; x += 24) ctx.fillRect(x, 0, 2, CARD_HEIGHT);
  for (let y = 0; y < CARD_HEIGHT; y += 24) ctx.fillRect(0, y, CARD_WIDTH, 2);
  // deterministic pixel stars
  const rnd = seededRandom(op.seed);
  const palette = [COLORS.white, COLORS.green, COLORS.turquoise, COLORS.purple, COLORS.orange];
  for (let i = 0; i < 90; i++) {
    const s = rnd() < 0.8 ? 4 : 8;
    ctx.globalAlpha = 0.25 + rnd() * 0.5;
    ctx.fillStyle = palette[Math.floor(rnd() * palette.length)];
    ctx.fillRect(Math.floor((rnd() * CARD_WIDTH) / 4) * 4, Math.floor((rnd() * CARD_HEIGHT) / 4) * 4, s, s);
  }
  ctx.globalAlpha = 1;
  // pixel hills at the very bottom
  ctx.fillStyle = '#1d1630';
  for (let x = 0; x < CARD_WIDTH; x += 24) {
    const h = 26 + Math.round(Math.sin(x / 90) * 8 + Math.sin(x / 37) * 4); // stays below the footer text
    ctx.fillRect(x, CARD_HEIGHT - h, 24, h);
  }
}

function pixelBox(ctx, x, y, w, h, fill, border, t = 6) {
  // rectangle with notched (stepped) corners
  ctx.fillStyle = border;
  ctx.fillRect(x + t, y, w - 2 * t, h);
  ctx.fillRect(x, y + t, w, h - 2 * t);
  ctx.fillStyle = fill;
  ctx.fillRect(x + 2 * t, y + t, w - 4 * t, h - 2 * t);
  ctx.fillRect(x + t, y + 2 * t, w - 2 * t, h - 4 * t);
}

function drawFrame(ctx, op) {
  const i = op.inset;
  const t = 8;
  const w = CARD_WIDTH - 2 * i;
  const h = CARD_HEIGHT - 2 * i;
  // outer border, colour split top/bottom by identity (player accent above, developer accent below)
  const edge = (color, yFrom, yTo) => {
    ctx.fillStyle = color;
    ctx.fillRect(i, yFrom, t, yTo - yFrom);
    ctx.fillRect(i + w - t, yFrom, t, yTo - yFrom);
  };
  edge(op.colorA, i + t, CARD_HEIGHT / 2);
  edge(op.colorB, CARD_HEIGHT / 2, i + h - t);
  ctx.fillStyle = op.colorA;
  ctx.fillRect(i + t, i, w - 2 * t, t);
  ctx.fillStyle = op.colorB;
  ctx.fillRect(i + t, i + h - t, w - 2 * t, t);
  // corner studs
  ctx.fillStyle = COLORS.white;
  for (const [cx, cy] of [[i, i], [i + w - t, i], [i, i + h - t], [i + w - t, i + h - t]]) ctx.fillRect(cx, cy, t, t);
  // inner thin line
  ctx.fillStyle = 'rgba(245,245,245,0.12)';
  ctx.fillRect(i + 16, i + 16, w - 32, 2);
  ctx.fillRect(i + 16, i + h - 18, w - 32, 2);
  ctx.fillRect(i + 16, i + 16, 2, h - 32);
  ctx.fillRect(i + w - 18, i + 16, 2, h - 32);
}

function drawPanel(ctx, op) {
  // drop shadow
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(op.x + 12, op.y + 12, op.w, op.h);
  pixelBox(ctx, op.x, op.y, op.w, op.h, COLORS.bg2, op.accent, 6);
  // scanlines
  ctx.fillStyle = 'rgba(245,245,245,0.02)';
  for (let y = op.y + 12; y < op.y + op.h - 12; y += 6) ctx.fillRect(op.x + 12, y, op.w - 24, 2);
  // corner brackets in secondary accent
  ctx.fillStyle = op.accent2;
  const b = 28;
  const t = 6;
  ctx.fillRect(op.x + op.w - 20 - b, op.y + op.h - 20 - t, b, t);
  ctx.fillRect(op.x + op.w - 20 - t, op.y + op.h - 20 - b, t, b);
}

function drawStage(ctx, op) {
  const { x, y, size } = op;
  pixelBox(ctx, x, y, size, size, '#141414', 'rgba(245,245,245,0.14)', 4);
  if (op.kind === 'developer') {
    // dev stage: terminal-like code rows
    ctx.fillStyle = 'rgba(66,214,197,0.10)';
    for (let r = 0; r < 9; r++) {
      const len = 40 + ((r * 53) % 140);
      ctx.fillRect(x + 24 + (r % 3) * 16, y + 24 + r * 22, len, 8);
    }
  } else {
    // player stage: sky glow + horizon
    ctx.fillStyle = 'rgba(155,114,207,0.12)';
    ctx.fillRect(x + 8, y + 8, size - 16, size * 0.55);
  }
  // floor glow
  ctx.fillStyle = op.accent;
  ctx.globalAlpha = 0.28;
  ctx.fillRect(x + 56, y + size - 36, size - 112, 12);
  ctx.globalAlpha = 0.5;
  ctx.fillRect(x + 88, y + size - 30, size - 176, 8);
  ctx.globalAlpha = 1;
  const scale = Math.floor(size / SPRITE_SIZE);
  drawSprite(ctx, op.id, x + (size - SPRITE_SIZE * scale) / 2, y + (size - SPRITE_SIZE * scale) / 2 - 4, scale);
}

function drawText(ctx, op) {
  ctx.font = op.font;
  ctx.textBaseline = 'top';
  ctx.textAlign = op.align;
  op.lines.forEach((line, i) => {
    const y = op.y + i * op.lineHeight;
    if (op.shadow) {
      ctx.fillStyle = op.shadow;
      ctx.fillText(line, op.x + 6, y + 6);
    }
    ctx.fillStyle = op.color;
    ctx.fillText(line, op.x, y);
  });
}

function drawTag(ctx, op) {
  pixelBox(ctx, op.x, op.y, op.w, op.h, op.bg, op.bg, 4);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(op.x + 4, op.y + op.h, op.w - 4, 6);
  ctx.font = op.font;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillStyle = op.color;
  ctx.fillText(op.text, op.x + op.w / 2, op.y + op.h / 2 + 2);
}

function drawBar(ctx, op) {
  ctx.fillStyle = '#0d0d0d';
  ctx.fillRect(op.x, op.y, op.w, op.h);
  const segs = op.max;
  const gap = 4;
  const segW = (op.w - 8 - gap * (segs - 1)) / segs;
  for (let i = 0; i < segs; i++) {
    ctx.fillStyle = i < op.value ? op.color : 'rgba(245,245,245,0.08)';
    ctx.fillRect(Math.round(op.x + 4 + i * (segW + gap)), op.y + 4, Math.floor(segW), op.h - 8);
  }
}

function drawDivider(ctx, op) {
  ctx.fillStyle = op.color;
  ctx.globalAlpha = 0.5;
  for (let x = op.x; x < op.x + op.w; x += 16) ctx.fillRect(x, op.y, 8, 4);
  ctx.globalAlpha = 1;
}

const DRAW = { divider: drawDivider, background: drawBackground, frame: drawFrame, panel: drawPanel, stage: drawStage, text: drawText, tag: drawTag, bar: drawBar };

/** Draws the full card into a 1080x1920 context. Returns the layout ops (useful for checks). */
export function renderCard(ctx, data) {
  const measure = (text, f) => {
    ctx.font = f;
    return ctx.measureText(text).width;
  };
  const ops = layoutCard(data, measure);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  for (const op of ops) DRAW[op.type](ctx, op);
  ctx.restore();
  return ops;
}

/** Pairwise overlap check of content boxes (used by tests and the in-browser self check). */
export function findOverlaps(ops) {
  const boxes = ops.filter((op) => op.box).map((op) => ({ role: op.role ?? op.type, ...op.box }));
  const hits = [];
  for (let a = 0; a < boxes.length; a++)
    for (let b = a + 1; b < boxes.length; b++) {
      const A = boxes[a];
      const B = boxes[b];
      if (A.x < B.x + B.w && B.x < A.x + A.w && A.y < B.y + B.h && B.y < A.y + A.h) hits.push([A.role, B.role]);
    }
  return hits;
}
