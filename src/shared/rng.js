// Randomness (team PL). Games call only rnd/ri/pick/shuffle — never Math.random.
// The shell swaps the source via setRng(): that is how the daily puzzle and duels are identical for everyone.
let cur = Math.random;
export function rnd() { return cur(); }
export function setRng(f) { cur = f || Math.random; }
export function getRng() { return cur; }
export function ri(a, b) { return a + Math.floor(cur() * (b - a + 1)); }
export function pick(a) { return a[Math.floor(cur() * a.length)]; }
export function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(cur() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
// mulberry32 — the same generator as v2 (keeps duel codes and the daily puzzle compatible)
export function seeded(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let x = Math.imul(s ^ s >>> 15, 1 | s); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; }; }
// Run f with the given random source and restore the previous one
export function withRng(r, f) { const sv = cur; cur = r; try { return f(); } finally { cur = sv; } }
