// Shared shell state (team PL). Screens import app, not each other — so there are no cycles.
// app.show / app.start / app.openPre are assigned by app.js at startup.
import { KEY, normalize } from './state.js';

export const app = {
  S: null,
  storage: null,
  version: 'dev',
  lastRaw: null,     // what this tab last wrote or read — to notice writes from other tabs
  memoryOnly: false, // localStorage unavailable: progress lives only in this page
  onSaveFail: () => {},
  save() {
    const raw = JSON.stringify(app.S);
    try { app.storage.setItem(KEY, raw); app.lastRaw = raw; return true; } catch (e) { app.onSaveFail(); return false; }
  },
  // Adopt progress written by another tab since our last read/write (call before changing state). Returns true if adopted.
  reloadIfChanged() {
    let raw = null;
    try { raw = app.storage.getItem(KEY); } catch (e) { return false; }
    if (raw === app.lastRaw) return false;
    app.lastRaw = raw;
    if (raw == null) return false; // deleted elsewhere — handled by the storage listener
    try { app.S = normalize(JSON.parse(raw)); return true; } catch (e) { return false; }
  },
  show: () => {},
  start: () => {},
  openPre: () => {},
  refreshTop: () => {},
};

// Storage: localStorage, or memory if it is unavailable (private mode, sandboxed iframe)
export function pickStorage() {
  try { const k = '__zerde_probe'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return localStorage; } catch (e) { /* fall back to memory below */ }
  app.memoryOnly = true;
  const m = new Map();
  return {
    get length() { return m.size; }, key: i => [...m.keys()][i] ?? null,
    getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: k => { m.delete(k); },
  };
}
