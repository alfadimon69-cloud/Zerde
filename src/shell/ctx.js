// Shared shell state (team PL). Screens import app, not each other — so there are no cycles.
// app.show / app.start / app.openPre are assigned by app.js at startup.
import { save as saveState } from './state.js';

export const app = {
  S: null,
  storage: null,
  version: 'dev',
  save() { saveState(app.storage, app.S); },
  show: () => {},
  start: () => {},
  openPre: () => {},
  refreshTop: () => {},
};

// Storage: localStorage, or memory if it is unavailable (private mode, sandboxed iframe)
export function pickStorage() {
  try { const k = '__zerde_probe'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return localStorage; } catch (e) { /* fall back to memory below */ }
  const m = new Map();
  return {
    get length() { return m.size; }, key: i => [...m.keys()][i] ?? null,
    getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: k => { m.delete(k); },
  };
}
