// Duels by code (team SO, tasks SO-1, SO-3). Code "QS6-4821": game, level, seed.
// Format compatible with v2: the same codes give the same tasks.
import { G, DUEL, ABBR } from './registry.js';
import { clamp } from '../shared/util.js';
import { pointsFor } from './stair.js';

export function parseCode(s) {
  const m = String(s).toUpperCase().replace(/\s+/g, '').match(/^([A-Z]{2})(\d{1,2})-?(\d{4})$/);
  if (!m || !DUEL[m[1]]) return null;
  const id = DUEL[m[1]], lv = +m[2];
  if (lv < 1 || lv > G[id].max) return null;
  return { id, lv, seed: +m[3], code: `${m[1]}${lv}-${m[3]}` };
}

// Lenient search for a code in anything a person pastes or types (UI only; the server uses strict parseCode):
// the whole share message, lower case, spaces, an en dash, Cyrillic look-alike letters (C, E, M typed in Cyrillic)
// or the Russian keyboard layout (the keys for QS pressed while the layout is Russian).
const HOMOGLYPH = { А: 'A', В: 'B', С: 'C', Е: 'E', Н: 'H', К: 'K', М: 'M', О: 'O', Р: 'P', Т: 'T', Х: 'X', У: 'Y' };
const RU_LAYOUT = 'йцукенгшщзфывапролдячсмить';
const EN_LAYOUT = 'qwertyuiopasdfghjklzxcvbnm';
const toLatin = (s, table) => s.replace(/[А-Яа-яЁё]/g, ch => table(ch) || ch);
export function findCode(text) {
  const s = String(text ?? '').slice(0, 500);
  const variants = [
    s,
    toLatin(s, ch => HOMOGLYPH[ch.toUpperCase()]),
    toLatin(s, ch => { const i = RU_LAYOUT.indexOf(ch.toLowerCase()); return i >= 0 ? EN_LAYOUT[i] : null; }),
  ];
  for (const v of variants) {
    const re = /(?:^|[^A-Z])([A-Z]{2})\s*(\d{1,2})\s*[-–—]?\s*(\d{4})(?!\d)/g;
    const up = v.toUpperCase();
    let m;
    while ((m = re.exec(up))) { const d = parseCode(`${m[1]}${m[2]}-${m[3]}`); if (d) return d; }
  }
  return null;
}

export function makeDuel(id, lv, rand = Math.random) {
  const seed = 1000 + Math.floor(rand() * 9000);
  return parseCode(`${ABBR[id]}${clamp(lv || 1, 1, G[id].max)}-${seed}`);
}

// Fastest plausible answer, ms (used to validate results on the "server")
const MIN_ANSWER_MS = 250;

// Maximum score that can honestly be reached in a duel with this code
export function maxScore(d) {
  const g = G[d.id];
  const answers = g.time ? Math.ceil((g.time * 1000) / (MIN_ANSWER_MS + (g.gap ?? 700))) : g.rounds;
  return answers * pointsFor(d.lv);
}

// Duel result validation (SO-3): what the server must check before showing a result on the leaderboard
export function validateDuelResult(r) {
  if (!r || typeof r !== 'object') return { ok: false, reason: 'format' };
  const d = parseCode(r.code);
  if (!d) return { ok: false, reason: 'code' };
  const int = x => Number.isInteger(x) && x >= 0;
  if (!int(r.score) || !int(r.acc) || !int(r.n)) return { ok: false, reason: 'format' };
  if (r.acc > 100) return { ok: false, reason: 'acc' };
  if (r.score > maxScore(d)) return { ok: false, reason: 'score' };
  const g = G[d.id];
  if (!g.time && r.n > g.rounds) return { ok: false, reason: 'rounds' };
  const correct = Math.round(r.score / pointsFor(d.lv));
  if (correct * pointsFor(d.lv) !== r.score) return { ok: false, reason: 'score' };
  if (r.n && correct > r.n) return { ok: false, reason: 'score' };
  if (typeof r.ms === 'number' && correct && r.ms / correct < MIN_ANSWER_MS) return { ok: false, reason: 'speed' };
  return { ok: true, d };
}
