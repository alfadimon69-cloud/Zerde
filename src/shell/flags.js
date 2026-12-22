// Feature flags (team PL). Everything unfinished or experimental lives behind a flag.
//   ?flags=accounts,board  — turn on and remember in this browser
//   ?flags=none            — turn all off
// Flag list and owners — docs/decisions.md ("Flags").
export const KNOWN = {
  accounts: 'ID: прототип входа по коду и синхронизации (демо-сервер в браузере)',
  board: 'SO: таблица результатов по коду дуэли (демо-сервер в браузере)',
  debug: 'AN: печатать события аналитики в консоль; открывает отладочный хук window.__z',
  test: 'QA: отладочный хук window.__z для автотестов (в обычной работе выключен)',
};
export const FLAGS_KEY = 'zerde-flags';

let on = new Set();

export function initFlags(search, storage) {
  try { (JSON.parse(storage.getItem(FLAGS_KEY)) || []).forEach(f => KNOWN[f] && on.add(f)); } catch (e) { /* nothing saved */ }
  const m = /[?&]flags=([^&#]*)/.exec(search || '');
  if (m) {
    const list = decodeURIComponent(m[1]).split(',').map(s => s.trim()).filter(Boolean);
    if (list.includes('none')) on = new Set();
    for (const f of list) if (KNOWN[f]) on.add(f);
    try { storage.setItem(FLAGS_KEY, JSON.stringify([...on])); } catch (e) { /* not remembered */ }
  }
  return [...on];
}
export const flag = name => on.has(name);
export function setFlag(name, v, storage) {
  if (!KNOWN[name]) return;
  if (v) on.add(name); else on.delete(name);
  try { storage && storage.setItem(FLAGS_KEY, JSON.stringify([...on])); } catch (e) { /* not remembered */ }
}
