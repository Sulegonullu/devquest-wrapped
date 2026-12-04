// PNG export of the result card: wait for fonts → render the dedicated card canvas off-screen →
// verify size → encode PNG → verify signature → download (or share). Errors become friendly messages.

import { renderCard, cardKind, CARD_WIDTH, CARD_HEIGHT } from './card.js';

export class ExportError extends Error {
  constructor(code) {
    super(code);
    this.name = 'ExportError';
    this.code = code;
  }
}

const MESSAGES = {
  FONTS: 'Fontlar yüklenemedi. Bağlantını kontrol edip tekrar dene.',
  CANVAS: 'Tarayıcın kart görselini oluşturamadı. Farklı bir tarayıcı deneyebilirsin.',
  SIZE: 'Kart doğru ölçülerde oluşturulamadı. Lütfen tekrar dene.',
  ENCODE: 'PNG dosyası oluşturulamadı. Lütfen tekrar dene.',
  DATA: 'Sonuçların eksik görünüyor. Testleri tamamlayıp tekrar dene.',
  SHARE: 'Paylaşım tamamlanamadı. Kartı indirip kendin paylaşabilirsin.',
  CLIPBOARD: 'Kart panoya kopyalanamadı. Kartı indirip paylaşabilirsin.',
  UNKNOWN: 'Bir şeyler ters gitti. Lütfen tekrar dene.',
};

/** User-facing message for any error — never exposes stack traces or internals. */
export function friendlyMessage(err) {
  return MESSAGES[err?.code] ?? MESSAGES.UNKNOWN;
}

const FONT_SPECS = [
  '400 40px "Press Start 2P"',
  '700 40px "Pixelify Sans"',
  '400 40px VT323',
];
const FONT_SAMPLE = 'DEVQUEST ÇĞİÖŞÜ çğıöşü 2026';

/** Waits until every card font (incl. Turkish glyph subsets) is loaded, with a timeout. */
export async function waitForFonts(timeoutMs = 8000) {
  if (!document.fonts) return;
  const load = Promise.all(FONT_SPECS.map((spec) => document.fonts.load(spec, FONT_SAMPLE))).then(() => document.fonts.ready);
  const timeout = new Promise((_, reject) => setTimeout(() => reject(new ExportError('FONTS')), timeoutMs));
  await Promise.race([load, timeout]);
  if (!FONT_SPECS.every((spec) => document.fonts.check(spec, FONT_SAMPLE))) throw new ExportError('FONTS');
}

/** Renders the export-only card on a fresh, detached canvas. */
export function createCardCanvas(data) {
  try {
    cardKind(data);
  } catch {
    throw new ExportError('DATA');
  }
  const canvas = document.createElement('canvas');
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new ExportError('CANVAS');
  renderCard(ctx, data);
  if (canvas.width !== CARD_WIDTH || canvas.height !== CARD_HEIGHT) throw new ExportError('SIZE');
  return canvas;
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function toBlob(canvas) {
  return new Promise((resolve, reject) => {
    try {
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new ExportError('ENCODE'))), 'image/png');
    } catch {
      reject(new ExportError('ENCODE'));
    }
  });
}

/** Reads width/height from the PNG IHDR chunk and checks the signature. */
export async function verifyPng(blob) {
  if (!blob || blob.type !== 'image/png' || blob.size < 1000) throw new ExportError('ENCODE');
  const head = new Uint8Array(await blob.slice(0, 24).arrayBuffer());
  if (!PNG_SIGNATURE.every((b, i) => head[i] === b)) throw new ExportError('ENCODE');
  const view = new DataView(head.buffer);
  const width = view.getUint32(16);
  const height = view.getUint32(20);
  if (width !== CARD_WIDTH || height !== CARD_HEIGHT) throw new ExportError('SIZE');
  return { width, height, bytes: blob.size };
}

export function fileNameFor(data) {
  // ids come from the fixed whitelist (validated by cardKind), so the file name can't carry user input
  const kind = cardKind(data);
  if (kind === 'both') return `devquest-wrapped-2026-${data.player}-${data.developer}.png`;
  return `devquest-wrapped-2026-${kind}-${data[kind]}.png`;
}

// ---------- platform hints (pure, UA passed in for testability) ----------

/** In-app browsers of social apps often ignore downloads; we show the image so it can be long-pressed. */
export function isInAppBrowser(ua = '') {
  return /(Instagram|FBAN|FBAV|FB_IAB|Line\/|LinkedInApp|Snapchat|TikTok|musical_ly|BytedanceWebview|Twitter)/i.test(String(ua));
}

/** iPhone / iPad (incl. iPadOS that reports itself as Mac with touch). */
export function isIOS(ua = '', maxTouchPoints = 0) {
  return /iP(hone|od|ad)/.test(String(ua)) || (/Macintosh/.test(String(ua)) && maxTouchPoints > 1);
}

export function supportsDownloadAttribute() {
  try {
    return 'download' in HTMLAnchorElement.prototype;
  } catch {
    return false;
  }
}

/** True when an image can be written to the clipboard (desktop "share" alternative). */
export function canCopyImage() {
  try {
    return typeof ClipboardItem !== 'undefined' && typeof navigator.clipboard?.write === 'function' && window.isSecureContext;
  } catch {
    return false;
  }
}

/**
 * Copies the PNG to the clipboard. Takes a promise so the clipboard write starts inside the click
 * (Safari requires the ClipboardItem to be created synchronously in the user gesture).
 */
export async function copyImage(blobPromise) {
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blobPromise })]);
  } catch (err) {
    throw err instanceof ExportError ? err : new ExportError('CLIPBOARD');
  }
}

/** Full pipeline. Returns { blob, fileName, width, height, bytes }. */
export async function buildCardPng(data) {
  try {
    await waitForFonts();
    const canvas = createCardCanvas(data);
    const blob = await toBlob(canvas);
    const info = await verifyPng(blob);
    return { blob, fileName: fileNameFor(data), ...info };
  } catch (err) {
    throw err instanceof ExportError ? err : new ExportError('UNKNOWN');
  }
}

export function downloadBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.rel = 'noopener';
  a.hidden = true;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/** True when the browser can share PNG files through the Web Share API. */
export function canShareFiles() {
  try {
    if (!navigator.share || !navigator.canShare) return false;
    const probe = new File([new Uint8Array(8)], 'probe.png', { type: 'image/png' });
    return navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
}

/** Shares the card. Returns 'shared' | 'cancelled'. Throws ExportError('SHARE') on failure. */
export async function shareBlob(blob, fileName) {
  const file = new File([blob], fileName, { type: 'image/png' });
  try {
    await navigator.share({
      files: [file],
      title: 'DevQuest Wrapped 2026',
      text: 'Bu yıl oyun dünyasında kimdim? #DevQuestWrapped',
    });
    return 'shared';
  } catch (err) {
    if (err?.name === 'AbortError') return 'cancelled';
    throw new ExportError('SHARE');
  }
}
