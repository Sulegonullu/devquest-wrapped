// Safe DOM helpers. Text is only ever set through textContent — no innerHTML anywhere in the app.

const ALLOWED_ATTRS = new Set([
  'id', 'class', 'type', 'role', 'tabindex', 'href', 'for', 'name', 'value', 'maxlength', 'autocomplete',
  'placeholder', 'width', 'height', 'disabled', 'hidden', 'lang', 'inputmode', 'spellcheck', 'title',
  'aria-label', 'aria-live', 'aria-hidden', 'aria-pressed', 'aria-checked', 'aria-current', 'aria-describedby',
  'aria-labelledby', 'aria-valuenow', 'aria-valuemin', 'aria-valuemax', 'aria-valuetext', 'aria-busy',
  'data-option', 'data-action', 'data-quiz',
]);

/**
 * h('button', { class: 'btn', onClick: fn }, 'Text', childNode)
 * Attributes are whitelisted; strings children become text nodes.
 */
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith('on') && typeof value === 'function') {
      el.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (ALLOWED_ATTRS.has(key)) {
      if (key === 'href' && !/^#\/?[\w/-]*$/.test(String(value))) continue; // internal hash links only
      el.setAttribute(key, value === true ? '' : String(value));
    }
  }
  append(el, children);
  return el;
}

function append(el, children) {
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
}

export function clear(el) {
  el.replaceChildren();
}
