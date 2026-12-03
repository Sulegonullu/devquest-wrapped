// Input sanitising for the only free-text field: the optional player name shown on the card.
// The name is rendered with textContent / canvas fillText (never as HTML), but we still
// whitelist characters so the card can't carry markup, control chars or layout-breaking text.

export const NAME_MAX_LENGTH = 16;

// Letters (incl. Turkish ç ğ ı İ ö ş ü), digits, space, underscore, dot and dash.
const ALLOWED = /[^\p{L}\p{N} _.\-]/gu;

/** Returns a safe display name or '' (anonymous). Never throws. */
export function sanitizeName(input) {
  if (typeof input !== 'string') return '';
  const cleaned = input
    .normalize('NFC')
    .replace(ALLOWED, '')
    .replace(/\s+/g, ' ')
    .trim();
  return Array.from(cleaned).slice(0, NAME_MAX_LENGTH).join('').trim();
}

/** Upper-cases with Turkish rules (i → İ, ı → I) for pixel headings. */
export function upperTR(text) {
  return String(text).toLocaleUpperCase('tr-TR');
}
