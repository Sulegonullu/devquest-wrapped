// Original pixel-art characters, drawn in code on a 40x40 grid.
// One shared art direction (chibi proportions, 1px auto outline, 2-tone shading) — but every
// character has its own silhouette, palette, props and pose. Pure module: no DOM at import time.

export const SPRITE_SIZE = 40;
export const OUTLINE = '#160f1f';

const MOUTH = '#7a3346';
const BLUSH = '#ff8fa3';
const GOLD = '#ffcf4d';
const GOLD_D = '#c98f1d';
const WHITE = '#f5f5f5';

// ---------- drawing primitives ----------
const makeGrid = () => Array.from({ length: SPRITE_SIZE }, () => Array(SPRITE_SIZE).fill(null));
const inside = (x, y) => x >= 0 && y >= 0 && x < SPRITE_SIZE && y < SPRITE_SIZE;

function px(g, x, y, c) {
  if (inside(x, y)) g[y][x] = c;
}
function rect(g, x, y, w, h, c) {
  for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) px(g, xx, yy, c);
}
function disc(g, cx, cy, r, c) {
  for (let y = cy - r; y <= cy + r; y++)
    for (let x = cx - r; x <= cx + r; x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r + r * 0.6) px(g, x, y, c);
}
/** Draws an ASCII patch. '.' = skip, other chars resolved through `map`. */
function patch(g, x, y, rows, map) {
  rows.forEach((row, dy) => {
    [...row].forEach((ch, dx) => {
      if (ch === '.') return;
      const c = map[ch];
      if (c === undefined) throw new Error(`sprite patch: unknown char "${ch}"`);
      px(g, x + dx, y + dy, c);
    });
  });
}
const isSolid = (c) => typeof c === 'string' && !c.startsWith('rgba');

/** Adds a 1px outline around every solid shape (4-neighbourhood), only on empty cells. */
function outline(g, color = OUTLINE) {
  const src = g.map((row) => row.slice());
  for (let y = 0; y < SPRITE_SIZE; y++)
    for (let x = 0; x < SPRITE_SIZE; x++) {
      if (src[y][x] !== null) continue;
      const n = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => inside(x + dx, y + dy) && isSolid(src[y + dy][x + dx]));
      if (n) g[y][x] = color;
    }
  return g;
}

// ---------- shared figure ----------
// Head x14..25 / y8..18, torso y20..28, legs y29..34, shoes y35..37.
function arm(g, side, mode, o) {
  const L = side === 'L';
  const top = o.top;
  const sh = o.topShade;
  if (mode === 'down') {
    const x = L ? 11 : 26;
    rect(g, x, 20, 3, 8, top);
    rect(g, L ? 13 : 26, 21, 1, 7, sh);
    rect(g, x, 28, 3, 2, o.skin);
  } else if (mode === 'up') {
    const x = L ? 11 : 26;
    rect(g, x, 12, 3, 9, top);
    rect(g, L ? 13 : 26, 13, 1, 8, sh);
    rect(g, x, 10, 3, 2, o.skin);
  } else if (mode === 'out') {
    rect(g, L ? 9 : 26, 20, 5, 3, top);
    rect(g, L ? 9 : 26, 22, 5, 1, sh);
    rect(g, L ? 7 : 31, 20, 2, 3, o.skin);
  } else if (mode === 'hold') {
    rect(g, L ? 11 : 26, 20, 3, 6, top);
    rect(g, L ? 13 : 23, 25, 4, 2, top);
    rect(g, L ? 13 : 23, 26, 4, 1, sh);
  }
}

function eyes(g, style, o) {
  const d = OUTLINE;
  switch (style) {
    case 'happy':
      px(g, 16, 14, d); px(g, 17, 13, d); px(g, 18, 14, d);
      px(g, 21, 14, d); px(g, 22, 13, d); px(g, 23, 14, d);
      break;
    case 'closed':
      rect(g, 16, 14, 3, 1, d); rect(g, 21, 14, 3, 1, d);
      break;
    case 'focused':
      rect(g, 16, 13, 3, 1, d); rect(g, 21, 13, 3, 1, d);
      px(g, 17, 14, d); px(g, 22, 14, d);
      break;
    case 'fierce':
      px(g, 16, 12, d); px(g, 17, 12, d); px(g, 22, 12, d); px(g, 23, 12, d);
      rect(g, 17, 13, 1, 2, d); rect(g, 22, 13, 1, 2, d);
      break;
    case 'glasses':
      rect(g, 15, 12, 4, 4, o.glasses); rect(g, 21, 12, 4, 4, o.glasses);
      rect(g, 16, 13, 2, 2, 'rgba(220,240,255,0.9)'); rect(g, 22, 13, 2, 2, 'rgba(220,240,255,0.9)');
      rect(g, 19, 13, 2, 1, o.glasses);
      px(g, 17, 14, d); px(g, 22, 14, d);
      break;
    case 'tired':
      rect(g, 16, 13, 3, 1, d); rect(g, 21, 13, 3, 1, d);
      px(g, 17, 14, d); px(g, 22, 14, d);
      rect(g, 16, 15, 3, 1, '#8a6a9e'); rect(g, 21, 15, 3, 1, '#8a6a9e');
      break;
    default:
      rect(g, 17, 13, 1, 2, d); rect(g, 22, 13, 1, 2, d);
      px(g, 16, 13, WHITE); px(g, 23, 13, WHITE);
  }
}

function figure(g, o) {
  const legs = o.legs !== false;
  if (legs) {
    const wide = o.stance === 'wide';
    const lx = wide ? 14 : 15;
    const rx = wide ? 22 : 21;
    rect(g, 14, 29, 12, 2, o.pants);
    rect(g, lx, 29, 4, 6, o.pants);
    rect(g, rx, 29, 4, 6, o.pants);
    rect(g, rx + 3, 30, 1, 5, o.pantsShade);
    rect(g, lx + 3, 31, 1, 4, o.pantsShade);
    rect(g, lx - 1, 35, 5, 3, o.shoes);
    rect(g, rx, 35, 5, 3, o.shoes);
    rect(g, lx - 1, 37, 5, 1, o.shoesShade ?? OUTLINE);
    rect(g, rx, 37, 5, 1, o.shoesShade ?? OUTLINE);
  }
  // torso
  rect(g, 14, 20, 12, 9, o.top);
  rect(g, 24, 20, 2, 9, o.topShade);
  rect(g, 18, 19, 4, 1, o.skinShade);
  arm(g, 'L', o.armL ?? 'down', o);
  arm(g, 'R', o.armR ?? 'down', o);
  // head
  rect(g, 14, 9, 12, 10, o.skin);
  rect(g, 15, 8, 10, 1, o.skin);
  rect(g, 25, 10, 1, 8, o.skinShade);
  rect(g, 15, 18, 10, 1, o.skinShade);
  eyes(g, o.eyes ?? 'normal', o);
  if (o.blush) { px(g, 15, 16, BLUSH); px(g, 24, 16, BLUSH); }
  if (o.mouth !== false) rect(g, 19, 16, 2, 1, o.mouthColor ?? MOUTH);
}

const skinA = { skin: '#f2c39a', skinShade: '#d39468' };
const skinB = { skin: '#c98b5e', skinShade: '#a26a42' };
const skinC = { skin: '#8d5a3b', skinShade: '#6b4029' };
const skinD = { skin: '#ffd9b8', skinShade: '#e0a985' };

// ---------- PLAYER characters ----------
function explorer() {
  const g = makeGrid();
  // bedroll + backpack behind
  rect(g, 8, 19, 24, 11, '#8b5a2b');
  rect(g, 8, 27, 24, 2, '#5e3a1a');
  rect(g, 7, 16, 26, 3, '#c0504d');
  rect(g, 7, 16, 1, 3, '#8a2f2c'); rect(g, 32, 16, 1, 3, '#8a2f2c'); rect(g, 19, 16, 2, 3, '#8a2f2c');
  figure(g, {
    ...skinA, top: '#4f9d69', topShade: '#2f6b45', pants: '#3d5a80', pantsShade: '#2a3f5c',
    shoes: '#6b4429', armL: 'down', armR: 'out',
  });
  // straps
  rect(g, 16, 20, 1, 8, '#5e3a1a'); rect(g, 23, 20, 1, 8, '#5e3a1a');
  rect(g, 14, 27, 12, 1, '#5e3a1a'); px(g, 19, 27, GOLD);
  // hair under hat
  rect(g, 14, 10, 2, 3, '#6b3e26'); rect(g, 24, 10, 2, 3, '#6b3e26');
  // safari hat
  rect(g, 15, 4, 10, 4, '#c8a26b');
  rect(g, 16, 3, 8, 1, '#c8a26b');
  rect(g, 15, 7, 10, 1, '#7a5530');
  rect(g, 10, 8, 20, 2, '#d8b47a');
  rect(g, 10, 9, 20, 1, '#a8844f');
  // compass in right hand
  patch(g, 30, 14, [
    '.yyyy.',
    'yywwyy',
    'ywrwwy',
    'ywwrwy',
    'yywwyy',
    '.yyyy.',
  ], { y: GOLD, w: WHITE, r: '#e0524a' });
  // map in left hand
  rect(g, 4, 24, 7, 7, '#efe2b8');
  rect(g, 4, 24, 1, 7, '#c9b27a'); rect(g, 10, 24, 1, 7, '#c9b27a');
  px(g, 6, 26, '#e0524a'); px(g, 7, 27, '#e0524a'); px(g, 8, 28, '#e0524a');
  px(g, 8, 26, '#4f9d69'); px(g, 6, 29, '#3d5a80');
  return outline(g);
}

function conqueror() {
  const g = makeGrid();
  const steel = '#b8c4d6';
  const steelD = '#7d8aa3';
  // cape
  patch(g, 10, 19, [
    '....cccccccccccc....',
    '...cccccccccccccc...',
    '..cccccccccccccccc..',
    '..cccccccccccccccc..',
    '.cccccccccccccccccc.',
    '.cccccccccccccccccc.',
    '.cccccccccccccccccc.',
    'cccccccccccccccccccc',
    'cccccccccccccccccccc',
    'cccccccccccccccccccc',
    'cccccccccccccccccccc',
    'cccccccccccccccccccc',
    'ddcccccccccccccccddd',
    'ddcccdccccccdcccdddd',
    'd.ddd.dddddd.ddd.d.d',
  ], { c: '#b33a3a', d: '#7d2222' });
  figure(g, {
    ...skinB, top: steel, topShade: steelD, pants: '#4a4a5e', pantsShade: '#33334a',
    shoes: steelD, armL: 'down', armR: 'up', eyes: 'fierce',
  });
  // chest emblem + belt
  rect(g, 18, 22, 4, 3, '#FF9F43'); rect(g, 19, 21, 2, 5, '#FF9F43');
  rect(g, 14, 28, 12, 1, GOLD_D);
  // pauldrons
  rect(g, 10, 19, 5, 3, steel); rect(g, 25, 19, 5, 3, steel);
  rect(g, 10, 21, 5, 1, steelD); rect(g, 25, 21, 5, 1, steelD);
  // helmet + plume
  rect(g, 13, 6, 14, 6, steel);
  rect(g, 13, 11, 14, 1, steelD);
  rect(g, 13, 12, 2, 5, steel); rect(g, 25, 12, 2, 5, steelD);
  rect(g, 19, 6, 2, 6, steelD);
  rect(g, 17, 1, 6, 5, '#e0524a');
  rect(g, 23, 2, 3, 3, '#e0524a'); rect(g, 26, 3, 2, 2, '#b33a3a');
  // sword (raised in right hand)
  rect(g, 27, 0, 2, 9, '#e6ecf5'); rect(g, 28, 0, 1, 9, '#9fb0c8');
  rect(g, 24, 9, 8, 1, GOLD);
  // shield on left arm
  patch(g, 5, 20, [
    'ooooooo',
    'obbbbbo',
    'obbybbo',
    'obyyybo',
    'obbybbo',
    'obbbbbo',
    '.obbbo.',
    '..obo..',
  ], { o: '#FF9F43', b: '#2e4a7a', y: GOLD });
  return outline(g);
}

function collector() {
  const g = makeGrid();
  // loot sack behind, over the right shoulder
  disc(g, 31, 17, 7, '#b07a45');
  rect(g, 33, 12, 4, 10, '#8a5a30');
  // treasures sticking out
  patch(g, 26, 5, [
    '..p.......y...',
    '.ppp.....yyy..',
    'ppppp...yyyyy.',
    '.ppp.....yyy..',
    '..p...ss..y...',
    '......ss......',
  ], { p: '#9B72CF', y: GOLD, s: '#e6ecf5' });
  figure(g, {
    ...skinC, top: '#d9a441', topShade: '#a87a2a', pants: '#5b4a7a', pantsShade: '#3f3257',
    shoes: '#3a2a1a', armL: 'out', armR: 'up', eyes: 'happy', blush: true,
  });
  // belt with pouches
  rect(g, 14, 27, 12, 1, '#6b4429');
  rect(g, 15, 25, 3, 3, '#8b5a2b'); rect(g, 22, 25, 3, 3, '#8b5a2b');
  // hair + cap
  rect(g, 14, 9, 12, 2, '#e07b39');
  rect(g, 14, 5, 12, 4, '#2e8b57');
  rect(g, 10, 8, 6, 1, '#1f6b42');
  px(g, 20, 6, GOLD);
  // gem in left hand
  patch(g, 2, 15, [
    '..c..',
    '.ccc.',
    'cwccc',
    '.ccc.',
    '..c..',
  ], { c: '#42D6C5', w: WHITE });
  // coins on the ground
  rect(g, 7, 36, 3, 2, GOLD); rect(g, 30, 36, 3, 2, GOLD); rect(g, 33, 35, 3, 2, GOLD_D);
  return outline(g);
}

function cozy() {
  const g = makeGrid();
  const hair = '#3b2a4a';
  // long hair behind
  rect(g, 12, 9, 16, 13, hair);
  // potted plant (left) + books (right)
  patch(g, 1, 20, [
    '..ll...ll.',
    '.llll.llll',
    '.llLllLll.',
    '..lLlLll..',
    '...lLLl...',
    'll..LL..ll',
    'lll.LL.lll',
    '.lLLLLLLl.',
    '...LLLL...',
    '..tttttt..',
    '..tTTTTt..',
    '..tttttt..',
    '...tttt...',
    '...tttt...',
    '...tttt...',
    '...TTTT...',
  ], { l: '#6fcf6a', L: '#3c8f45', t: '#d7774a', T: '#a4522f' });
  patch(g, 30, 30, [
    '.oooooooo',
    '.oOOOOOOo',
    'ccccccccc',
    'cCCCCCCCc',
    '.pppppppp',
    '.pPPPPPPp',
    '.pppppppp',
  ], { o: '#FF9F43', O: '#c9741f', c: '#42D6C5', C: '#2a9d90', p: '#9B72CF', P: '#6e4ea0' });
  figure(g, {
    ...skinD, top: '#9B72CF', topShade: '#7a55ad', pants: '#5a4a6e', pantsShade: '#3f3350',
    shoes: '#f0e6d8', shoesShade: '#c9bba6', armL: 'hold', armR: 'hold', eyes: 'closed', blush: true,
  });
  // hoodie pocket + bangs
  rect(g, 15, 27, 10, 1, '#7a55ad');
  rect(g, 14, 9, 12, 2, hair); px(g, 14, 11, hair); px(g, 25, 11, hair);
  // beanie with pom-pom
  rect(g, 14, 5, 12, 4, '#C7F36B');
  rect(g, 14, 8, 12, 1, '#94b84a');
  rect(g, 19, 3, 2, 2, WHITE);
  // mug + steam
  patch(g, 17, 22, [
    'wwwww.',
    'wbbbww',
    'wwwww.w',
    'wwwwwww',
    'wwwww.',
  ], { w: WHITE, b: '#6b4429' });
  px(g, 18, 20, 'rgba(245,245,245,0.6)'); px(g, 19, 19, 'rgba(245,245,245,0.5)');
  px(g, 20, 20, 'rgba(245,245,245,0.6)'); px(g, 21, 19, 'rgba(245,245,245,0.5)');
  return outline(g);
}

function tryhard() {
  const g = makeGrid();
  figure(g, {
    ...skinB, top: '#2b2b3a', topShade: '#1d1d29', pants: '#3a3a4e', pantsShade: '#26263a',
    shoes: WHITE, shoesShade: '#FF9F43', armL: 'hold', armR: 'hold', eyes: 'focused', stance: 'wide',
  });
  // jersey stripes + number
  rect(g, 14, 20, 12, 1, '#FF9F43'); rect(g, 11, 23, 3, 1, '#FF9F43'); rect(g, 26, 23, 3, 1, '#FF9F43');
  patch(g, 17, 21, ['ww.ww', '.w..w', '.w.w.', 'ww.ww'], { w: WHITE });
  // hair + backwards cap
  rect(g, 14, 9, 12, 2, '#1b1b1b');
  rect(g, 14, 5, 12, 4, '#e0524a');
  rect(g, 18, 8, 4, 1, '#8a2f2c');
  // headset
  rect(g, 13, 4, 14, 1, '#2b2b3a');
  rect(g, 11, 10, 3, 6, '#42D6C5'); rect(g, 26, 10, 3, 6, '#42D6C5');
  rect(g, 11, 10, 1, 6, '#2a9d90'); rect(g, 28, 10, 1, 6, '#2a9d90');
  rect(g, 13, 17, 4, 1, '#2b2b3a'); px(g, 17, 17, '#FF9F43');
  // controller held in front
  patch(g, 14, 24, [
    '.kkkkkkkkkk.',
    'kkgkkkkkrkkk',
    'kgggkkkbkykk',
    'kkgkkkkkckkk',
    '.kkk....kkk.',
  ], { k: '#3a3a4e', g: '#C7F36B', r: '#e0524a', b: '#42D6C5', y: GOLD, c: '#9B72CF' });
  // energy drink + trophy
  patch(g, 32, 31, ['ggg', 'gyg', 'ggg', 'gyg', 'ggg', 'ggg'], { g: '#C7F36B', y: '#2b2b3a' });
  patch(g, 2, 30, [
    'yyyyy',
    'yyyyy',
    '.yyy.',
    '..y..',
    '..y..',
    '.ddd.',
    'ddddd',
  ], { y: GOLD, d: GOLD_D });
  return outline(g);
}

function fearless() {
  const g = makeGrid();
  const cloak = '#3a2a55';
  const cloakD = '#241a38';
  // flowing cloak behind
  patch(g, 9, 18, [
    '.....cccccccccc.....',
    '....cccccccccccc....',
    '...cccccccccccccc...',
    '...cccccccccccccc...',
    '..cccccccccccccccc..',
    '..cccccccccccccccc..',
    '..cccccccccccccccc..',
    '.cccccccccccccccccc.',
    '.cccccccccccccccccc.',
    '.cccccccccccccccccc.',
    'cccccccccccccccccccc',
    'cccccccccccccccccccc',
    'cccccccccccccccccccc',
    'dccccccccccccccccccd',
    'dddcccccccccccccdddd',
    'dddddcccdddccddddddd',
    '.d.ddddd.ddddd.dd.d.',
  ], { c: cloak, d: cloakD });
  figure(g, {
    ...skinA, top: '#2b2338', topShade: '#1b1626', pants: '#2b2338', pantsShade: '#1b1626',
    shoes: '#4a3a2a', armL: 'down', armR: 'out', eyes: 'fierce', mouth: false,
  });
  // hood
  rect(g, 13, 6, 14, 4, cloak);
  rect(g, 16, 4, 8, 2, cloak);
  rect(g, 18, 2, 3, 2, cloak);
  rect(g, 13, 10, 2, 10, cloak); rect(g, 25, 10, 2, 10, cloakD);
  rect(g, 15, 9, 10, 2, cloakD);
  rect(g, 15, 11, 10, 1, '#b07c5a');
  // scarf
  rect(g, 15, 18, 10, 3, '#FF9F43'); rect(g, 22, 21, 3, 5, '#FF9F43'); rect(g, 22, 25, 3, 1, '#c9741f');
  rect(g, 17, 17, 6, 1, '#FF9F43');
  // lantern
  rect(g, 32, 23, 1, 2, '#3a2f20');
  patch(g, 30, 25, [
    '.fff.',
    'fyyyf',
    'fyYyf',
    'fyyyf',
    '.fff.',
  ], { f: '#3a2f20', y: GOLD, Y: WHITE });
  for (const [x, y] of [[29, 26], [35, 26], [29, 28], [35, 28], [32, 31], [28, 27], [36, 27], [31, 31], [33, 31]])
    px(g, x, y, 'rgba(255,207,77,0.45)');
  // dagger on belt
  rect(g, 14, 27, 12, 1, '#4a3a2a'); rect(g, 15, 27, 1, 4, '#c9d3e0');
  return outline(g);
}

// ---------- DEVELOPER characters ----------
// Shared dev marker: a lanyard + ID badge on the chest.
function badge(g, color) {
  px(g, 17, 20, '#2b2b3a'); px(g, 18, 21, '#2b2b3a'); px(g, 22, 20, '#2b2b3a'); px(g, 21, 21, '#2b2b3a');
  rect(g, 19, 22, 2, 3, color); px(g, 19, 22, WHITE);
}

function bughunter() {
  const g = makeGrid();
  figure(g, {
    ...skinB, top: '#3d5a80', topShade: '#2a3f5c', pants: '#2b2b3a', pantsShade: '#1b1b26',
    shoes: '#C7F36B', shoesShade: '#6f8f3a', armL: 'down', armR: 'up', eyes: 'glasses', glasses: '#2b2b3a',
  });
  badge(g, '#C7F36B');
  // hair + hood strings
  rect(g, 14, 6, 12, 4, '#1b1b1b'); rect(g, 15, 5, 9, 1, '#1b1b1b'); px(g, 25, 10, '#1b1b1b');
  rect(g, 16, 23, 1, 3, WHITE); rect(g, 23, 23, 1, 3, WHITE);
  // magnifying glass
  rect(g, 27, 8, 1, 3, '#6b4429'); rect(g, 28, 7, 1, 2, '#6b4429');
  disc(g, 32, 4, 4, '#c9d3e0');
  disc(g, 32, 4, 3, 'rgba(66,214,197,0.55)');
  patch(g, 31, 3, ['g.g', 'ggg', '.g.'], { g: '#2f8f3a' });
  // laptop under left arm
  patch(g, 3, 21, [
    'ssssssss',
    'sbbbbbbs',
    'sbgbbbbs',
    'sbbgggbs',
    'sbbbbbbs',
    'ssssssss',
    'dddddddd',
  ], { s: '#9aa5b8', b: '#1b2a3a', g: '#C7F36B', d: '#6b768a' });
  // escaped bug
  patch(g, 30, 34, [
    'k...k',
    '.ggg.',
    'kgrgk',
    '.ggg.',
  ], { k: '#2b2b3a', g: '#6fcf6a', r: '#e0524a' });
  return outline(g);
}

function dreambuilder() {
  const g = makeGrid();
  const hair = '#6a3fa0';
  // big curly hair volume
  disc(g, 20, 10, 9, hair);
  // thought cloud with a castle
  patch(g, 0, 0, [
    '...wwwww..wwww..',
    '.wwwwwwwwwwwwww.',
    'wwwwwwwoowwwwwww',
    'wwwwwwooooowwwww',
    'wwwwooooooooowww',
    'wwwwowowooowowww',
    '.wwwoooooooooww.',
    '..wwwwwwwwwwww..',
    '.....ww....ww...',
  ], { w: WHITE, o: '#FF9F43' });
  px(g, 12, 11, WHITE); px(g, 11, 13, WHITE);
  figure(g, {
    ...skinD, top: WHITE, topShade: '#c9c3d6', pants: '#42D6C5', pantsShade: '#2a9d90',
    shoes: '#9B72CF', shoesShade: '#6e4ea0', armL: 'down', armR: 'up', eyes: 'happy', blush: true,
  });
  badge(g, '#9B72CF');
  // stars on shirt
  px(g, 16, 25, GOLD); px(g, 23, 24, '#9B72CF'); px(g, 15, 21, '#42D6C5');
  // bangs
  rect(g, 14, 8, 12, 2, hair); px(g, 14, 10, hair); px(g, 25, 10, hair);
  // star held up
  patch(g, 24, 3, [
    '...y...',
    '..yyy..',
    'yyyyyyy',
    '.yyyyy.',
    '.yy.yy.',
  ], { y: GOLD });
  for (const [x, y] of [[31, 2], [33, 6], [30, 9], [35, 12]]) px(g, x, y, '#C7F36B');
  // sketchbook in left hand
  rect(g, 6, 26, 6, 7, '#FF9F43'); rect(g, 7, 27, 4, 5, WHITE);
  rect(g, 8, 28, 2, 1, '#9B72CF'); rect(g, 8, 30, 3, 1, '#42D6C5');
  return outline(g);
}

function wizard() {
  const g = makeGrid();
  const robe = '#2a8f86';
  const robeD = '#1f6b64';
  const hat = '#4b3590';
  // long robe (no legs visible)
  patch(g, 12, 20, [
    '..rrrrrrrrrrrr..',
    '..rrrrrrrrrrrr..',
    '..rrrrrrrrrrrr..',
    '.rrrrrrrrrrrrrr.',
    '.rrrrrrrrrrrrrr.',
    '.rrrrrrrrrrrrrr.',
    '.rrrrrrrrrrrrrr.',
    'rrrrrrrrrrrrrrrr',
    'rrrrrrrrrrrrrrrr',
    'rrrrrrrrrrrrrrrr',
    'rrrrrrrrrrrrrrrr',
    'rrrrrrrrrrrrrrrr',
    'rrrrrrrrrrrrrrrr',
    'rrrrrrrrrrrrrrrr',
    'dddddddddddddddd',
    '.sss........sss.',
    '.sss........sss.',
  ], { r: robe, d: robeD, s: '#3a2a1a' });
  figure(g, {
    ...skinC, top: robe, topShade: robeD, legs: false, armL: 'down', armR: 'out', eyes: 'glasses', glasses: GOLD,
  });
  badge(g, '#42D6C5');
  rect(g, 19, 25, 2, 9, GOLD_D);
  rect(g, 26, 25, 2, 9, robeD);
  // hair
  rect(g, 14, 9, 12, 2, '#1b1b1b'); rect(g, 14, 11, 1, 4, '#1b1b1b'); rect(g, 25, 11, 1, 4, '#1b1b1b');
  // pointy hat
  patch(g, 10, 0, [
    '..........hh........',
    '.........hhh........',
    '........hhhh........',
    '.......hhhhhh.......',
    '.......hhhhhh.......',
    '......hhhyhhhh......',
    '.....hhhhhhhhhh.....',
    '.....hhhhhhhhyhh....',
    'bbbbbbbbbbbbbbbbbbbb',
    '.bbbbbbbbbbbbbbbbbb.',
  ], { h: hat, y: GOLD, b: '#5b43a8' });
  // staff with crystal (left hand)
  rect(g, 8, 10, 2, 28, '#6b4429'); rect(g, 9, 10, 1, 28, '#4a2e1a');
  patch(g, 6, 4, [
    '..c..',
    '.ccc.',
    'ccwcc',
    '.ccc.',
    '..c..',
    '.ccc.',
  ], { c: '#42D6C5', w: WHITE });
  for (const [x, y] of [[5, 3], [11, 3], [4, 6], [12, 6], [5, 9], [11, 9]]) px(g, x, y, 'rgba(66,214,197,0.5)');
  // floating code glyph </> from right hand
  patch(g, 29, 13, [
    '..g.....g...',
    '.g.....g..g.',
    'g.....g....g',
    '.g...g....g.',
    '..g.g....g..',
  ], { g: '#C7F36B' });
  return outline(g);
}

function pixelartist() {
  const g = makeGrid();
  const hair = '#f5d76e';
  // bob haircut behind face
  rect(g, 12, 8, 16, 12, hair);
  figure(g, {
    ...skinA, top: '#efe6d8', topShade: '#cbbfa9', pants: '#2b2b3a', pantsShade: '#1b1b26',
    shoes: '#e0524a', shoesShade: '#8a2f2c', armL: 'out', armR: 'up', eyes: 'normal', blush: true,
  });
  badge(g, '#FF9F43');
  // paint splatters on smock
  px(g, 15, 24, '#42D6C5'); px(g, 16, 25, '#42D6C5'); px(g, 23, 26, '#FF9F43');
  px(g, 22, 21, '#9B72CF'); px(g, 16, 27, '#C7F36B');
  // bangs + beret
  rect(g, 14, 8, 12, 2, hair); rect(g, 14, 10, 2, 1, hair);
  rect(g, 13, 5, 14, 3, '#e0524a');
  rect(g, 15, 4, 12, 1, '#e0524a');
  rect(g, 13, 7, 14, 1, '#a8302c');
  px(g, 20, 3, '#a8302c');
  // stylus held up
  rect(g, 27, 3, 1, 7, '#2b2b3a'); px(g, 27, 2, '#42D6C5'); px(g, 27, 1, '#42D6C5');
  // palette in left hand
  patch(g, 0, 17, [
    '.wwwwww.',
    'wwrwwgww',
    'wbwwwwyw',
    'wwwpww..',
    '.wwwwww.',
  ], { w: '#d9b98c', r: '#e0524a', g: '#C7F36B', b: '#42D6C5', y: GOLD, p: '#9B72CF' });
  // floating pixels
  rect(g, 31, 6, 2, 2, '#42D6C5'); rect(g, 34, 10, 2, 2, '#FF9F43'); rect(g, 31, 13, 2, 2, '#C7F36B');
  rect(g, 35, 3, 2, 2, '#9B72CF'); rect(g, 4, 28, 2, 2, '#FF9F43'); rect(g, 3, 32, 2, 2, '#42D6C5');
  return outline(g);
}

function architect() {
  const g = makeGrid();
  figure(g, {
    ...skinC, top: '#e8eef5', topShade: '#b9c6d6', pants: '#3d5a80', pantsShade: '#2a3f5c',
    shoes: '#5b3a29', armL: 'out', armR: 'down', eyes: 'glasses', glasses: '#2b2b3a',
  });
  // tie instead of a badge centre — badge on the side
  rect(g, 19, 20, 2, 1, '#2e4a7a'); rect(g, 19, 21, 2, 5, '#3d5a80'); px(g, 19, 26, '#3d5a80');
  rect(g, 22, 22, 2, 3, '#42D6C5'); px(g, 22, 22, WHITE);
  // hair sides + hard hat
  rect(g, 14, 9, 2, 3, '#1b1b1b'); rect(g, 24, 9, 2, 3, '#1b1b1b');
  rect(g, 15, 4, 10, 4, GOLD);
  rect(g, 16, 3, 8, 1, GOLD);
  rect(g, 19, 3, 2, 5, GOLD_D);
  rect(g, 12, 8, 16, 1, GOLD); rect(g, 12, 9, 16, 1, GOLD_D);
  // pencil behind ear
  rect(g, 26, 10, 1, 4, '#FF9F43'); px(g, 26, 14, '#2b2b3a');
  // unrolled blueprint (left)
  patch(g, 0, 12, [
    'ddddddd',
    'bbbbbbb',
    'blblblb',
    'bbbwbbb',
    'blwwwlb',
    'bbbwbbb',
    'blblwlb',
    'bbbbwbb',
    'blblwlb',
    'bwwwwwb',
    'blblblb',
    'bbbbbbb',
    'ddddddd',
  ], { b: '#2f5fa8', l: '#6f9fe8', w: WHITE, d: '#1f3f78' });
  // set square in right hand
  patch(g, 29, 25, [
    'o.....',
    'oo....',
    'o.o...',
    'o..o..',
    'o...o.',
    'oooooo',
  ], { o: '#42D6C5' });
  // floating diagram nodes
  rect(g, 31, 4, 3, 3, '#42D6C5'); rect(g, 35, 10, 3, 3, '#9B72CF'); rect(g, 30, 14, 3, 3, '#C7F36B');
  px(g, 34, 7, WHITE); px(g, 35, 8, WHITE); px(g, 32, 8, WHITE); px(g, 32, 10, WHITE); px(g, 31, 12, WHITE);
  return outline(g);
}

function jamsurvivor() {
  const g = makeGrid();
  const hair = '#3a2a1a';
  figure(g, {
    ...skinA, top: '#C7F36B', topShade: '#94b84a', pants: '#2b2b3a', pantsShade: '#1b1b26',
    shoes: '#FF9F43', shoesShade: '#c9741f', armL: 'up', armR: 'out', eyes: 'tired',
  });
  badge(g, '#FF9F43');
  rect(g, 14, 24, 12, 1, '#94b84a');
  // wild spiky hair
  patch(g, 12, 3, [
    '..h...h..h...h..',
    '..hh.hhh.hh.hh..',
    '.hhhhhhhhhhhhhh.',
    'hhhhhhhhhhhhhhhh',
    '.hhhhhhhhhhhhhh.',
  ], { h: hair });
  // headband "48"
  rect(g, 14, 8, 12, 2, '#e0524a');
  patch(g, 17, 8, ['w.w.www', 'www.ww.'], { w: WHITE });
  px(g, 26, 9, '#e0524a'); px(g, 27, 10, '#e0524a'); px(g, 27, 11, '#e0524a');
  // giant coffee mug raised
  patch(g, 8, 2, [
    '.s.s..',
    '..s.s.',
    'wwwwww..',
    'wbbbbw..',
    'wooooww.',
    'wooooo.w',
    'woooooww',
    'wooooo..',
    'wwwwww..',
  ], { s: 'rgba(245,245,245,0.55)', w: WHITE, b: '#5b3a29', o: '#FF9F43' });
  // open laptop to the right with a countdown
  patch(g, 30, 13, [
    'ssssssssss',
    'srrrrrrrrs',
    'srwwrwwrrs',
    'srrwrrwrrs',
    'srwwrwwrrs',
    'srrrrrrrrs',
    'ssssssssss',
    '.dddddddd.',
  ], { s: '#9aa5b8', r: '#2b1b2b', w: '#e0524a', d: '#6b768a' });
  // empty cans
  patch(g, 2, 31, ['ooo.ppp', 'oko.pkp', 'ooo.ppp', 'oko.pkp', 'ooo.ppp', 'ooo.ppp', 'ooo.ppp'], {
    o: '#FF9F43', p: '#9B72CF', k: '#2b2b3a',
  });
  patch(g, 31, 35, ['ccccc', 'ckkkc', 'ccccc'], { c: '#42D6C5', k: '#2b2b3a' });
  return outline(g);
}

const BUILDERS = Object.freeze({
  explorer, conqueror, collector, cozy, tryhard, fearless,
  bughunter, dreambuilder, wizard, pixelartist, architect, jamsurvivor,
});

export const SPRITE_IDS = Object.freeze(Object.keys(BUILDERS));

const cache = new Map();
/** Returns the (cached, frozen) 40x40 colour grid for a personality id. */
export function getSprite(id) {
  if (!Object.hasOwn(BUILDERS, id)) throw new Error('Unknown sprite');
  if (!cache.has(id)) cache.set(id, Object.freeze(BUILDERS[id]().map((r) => Object.freeze(r))));
  return cache.get(id);
}

/** Paints a sprite on any CanvasRenderingContext2D at integer scale. */
export function drawSprite(ctx, id, x, y, scale) {
  const grid = getSprite(id);
  for (let r = 0; r < SPRITE_SIZE; r++)
    for (let c = 0; c < SPRITE_SIZE; c++) {
      const color = grid[r][c];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x + c * scale, y + r * scale, scale, scale);
    }
}
