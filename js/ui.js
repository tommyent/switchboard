export const $ = selector => document.querySelector(selector);
export function node(tag, className = '', text = '') {
  const el = document.createElement(tag);
  el.className = className;
  el.textContent = text;
  return el;
}
export function message(text, error = false) {
  const el = $('#message');
  el.textContent = text;
  el.classList.toggle('error', error);
  el.setAttribute('role', error ? 'alert' : 'status');
  el.hidden = !text;
}
export function icon(item) {
  const box = node('span', 'extension-icon', item.name.slice(0, 1).toUpperCase());
  const candidate = [...(item.icons || [])].sort((a, b) => Math.abs(a.size - 48) - Math.abs(b.size - 48))[0];
  if (candidate && /^(chrome-extension:|chrome:|https?:|data:image\/)/.test(candidate.url)) {
    const img = document.createElement('img');
    img.src = candidate.url;
    img.alt = '';
    img.addEventListener('error', () => img.remove());
    box.append(img);
  }
  return box;
}
export function button(label, className, action) {
  const el = node('button', className, label);
  el.type = 'button';
  el.addEventListener('click', action);
  return el;
}
export function resultMessage(results, success) {
  const failures = results.filter(result => !result.ok);
  message(failures.length ? failures.map(result => result.error).join(' ') : success, failures.length > 0);
}
export function preserveFocus(render) {
  const key = document.activeElement?.dataset.focus;
  render();
  if (key) [...document.querySelectorAll('[data-focus]')].find(el => el.dataset.focus === key)?.focus();
}
export function installBrand() {
  for (const link of document.querySelectorAll('[data-open]')) link.addEventListener('click', async event => {
    event.preventDefault();
    try { await chrome.tabs.create({url: link.dataset.open}); }
    catch (error) { message(error.message, true); }
  });
}
