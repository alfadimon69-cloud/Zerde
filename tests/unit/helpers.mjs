// Общие помощники юнит-тестов
export function memStorage(init = {}) {
  const m = new Map(Object.entries(init));
  return {
    get length() { return m.size; }, key: i => [...m.keys()][i] ?? null,
    getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: k => { m.delete(k); },
    _map: m,
  };
}
// Детерминированный генератор для тестов
export function lcg(seed = 1) { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }
export const day = (y, m, d) => new Date(y, m - 1, d, 12, 0, 0);
