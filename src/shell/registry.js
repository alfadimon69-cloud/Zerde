// Game registry and everything derived from it (team PL): areas, tiers, daily workout, duel codes.
import { GAME_LIST } from '../games/index.js';
import { seeded, withRng, pick } from '../shared/rng.js';
import { dayKey, daySeed, clamp } from '../shared/util.js';

export const G = Object.fromEntries(GAME_LIST.map(x => [x.game.id, x.game]));
export const IDS = GAME_LIST.map(x => x.game.id);
export const VISIBLE = new Set(GAME_LIST.filter(x => x.visible).map(x => x.game.id));
export const TIERS = 7;

// Game categories (as in v2) and home-screen areas (PM decision: 4 areas)
export const CAT_ORDER = ['mem', 'math', 'att', 'log', 'spd', 'wrd'];
export const DIRS = ['log', 'math', 'mem', 'att'];
const CAT_TO_DIR = { log: 'log', math: 'math', mem: 'mem', att: 'att', spd: 'att', wrd: null };
export const dirOf = id => CAT_TO_DIR[G[id].cat] ?? null;
export const gamesOfDir = d => IDS.filter(id => VISIBLE.has(id) && dirOf(id) === d);
export const extraGames = () => IDS.filter(id => VISIBLE.has(id) && dirOf(id) == null);
export const DIR_COLOR = { log: 'log', math: 'math', mem: 'mem', att: 'att' };

// ── tiers ───────────────────────────────────────────────────────────
// Tier index (0..6) for a game level
export function tierOf(id, lv) {
  const t = G[id].tiers; let i = 0;
  for (let k = 0; k < t.length; k++) if (lv >= t[k]) i = k;
  return i;
}
// Levels of tier i: [first, last]
export function tierRange(id, i) {
  const g = G[id];
  return [g.tiers[i], i < TIERS - 1 ? g.tiers[i + 1] - 1 : g.max];
}
// Share completed within the tier (0..1) — for the progress bar
export function tierProgress(id, lv) {
  const i = tierOf(id, lv), [a, b] = tierRange(id, i);
  return b > a ? (lv - a) / (b - a + 1) : 1;
}
export const tierStart = (id, i) => G[id].tiers[clamp(i, 0, TIERS - 1)];

// ── daily workout (as in v2: same game order and same seed) ──
export function todayTrio(key = dayKey()) {
  return withRng(seeded(daySeed(key) + 7), () => {
    const by = c => IDS.filter(i => G[i].cat === c && i !== 'loci');
    return [pick(by('mem')), pick(by('math')), pick(IDS.filter(i => !['mem', 'math'].includes(G[i].cat) && i !== 'sudoku'))];
  });
}

// ── duel codes (compatible with v2) ────────────────────────────────
export const DUEL = { QS: 'speed', ML: 'cmp', CW: 'stroop', TS: 'sw', MC: 'chain', PT: 'seq', DP: 'pct', DS: 'digits', BS: 'corsi', CE: 'ufov', ST: 'schulte', GN: 'gonogo' };
export const ABBR = Object.fromEntries(Object.entries(DUEL).map(([a, b]) => [b, a]));
