// Strict validation of progress data (teams PL and ID). Everything read from browser storage, received from a server
// or merged from another device passes through here: unknown keys are dropped, types are coerced, numbers are clamped,
// strings are checked against patterns, maps are capped. A tampered or corrupted save can't break the app or inject markup.
// Output objects only ever receive keys that match an allowlist pattern — "__proto__" can never be assigned.
import { LANGS } from '../shared/i18n.js';

const TS_MAX = 4102444800000; // 2100-01-01
const RE = {
  device: /^d[a-z0-9]{8}$/,
  game: /^[a-z][a-z0-9]{1,23}$/,
  day: /^(19|20)\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/,
  code: /^[A-Z]{2}\d{1,2}-\d{4}$/,
  course: /^[a-z][a-z0-9]{1,23}\.\d{1,2}$/,
  badge: /^[a-zA-Z][a-zA-Z0-9]{0,23}$/,
  time: /^([01]\d|2[0-3]):[0-5]\d$/,
  email: /^[^\s@<>"'`]{1,64}@[^\s@<>"'`]{1,100}\.[^\s@<>"'`]{2,20}$/,
  token: /^tk_[a-z0-9]{8,80}$/,
};
const DIRS = ['log', 'math', 'mem', 'att'];
// Never accepted as map keys, whatever the pattern says (defence in depth against prototype tricks)
const BAD_KEYS = new Set(['__proto__', 'constructor', 'prototype', 'toString', 'valueOf', 'hasOwnProperty', 'isPrototypeOf', 'propertyIsEnumerable', 'toLocaleString']);

// Limits known only to the shell (game ids and their max level); set once at startup, tests can set their own
let limits = { games: null };
export function setLimits(l) { limits = { games: l.games || null }; }
const maxLv = id => (limits.games && limits.games[id]) || 99;
const gameOk = id => RE.game.test(id) && (!limits.games || Object.prototype.hasOwnProperty.call(limits.games, id));

const isObj = x => x !== null && typeof x === 'object' && !Array.isArray(x);
// Integer clamped to [lo, hi]. Invalid input gives the 4th argument if one is passed (even undefined = "drop"), else lo.
export const int = (x, lo, hi, ...fallback) => {
  const n = typeof x === 'number' ? x : typeof x === 'string' && x.trim() !== '' ? Number(x) : NaN;
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : (fallback.length ? fallback[0] : lo);
};
const real = (x, lo, hi) => (typeof x === 'number' && Number.isFinite(x) ? Math.min(hi, Math.max(lo, Math.round(x * 10) / 10)) : null);
const ts = x => int(x, 0, TS_MAX, 0);
const bool = x => x === true;

// A map whose keys must match `keyOk`; each value is cleaned by `val` (return undefined to drop); at most `cap` keys
function map(o, keyOk, val, cap) {
  const r = {};
  if (!isObj(o)) return r;
  let n = 0;
  for (const k of Object.keys(o)) {
    if (n >= cap) break;
    if (BAD_KEYS.has(k) || !keyOk(k)) continue;
    const v = val(o[k], k);
    if (v === undefined) continue;
    r[k] = v; n++;
  }
  return r;
}
const counter = (o, hi) => map(o, k => RE.device.test(k), v => int(v, 0, hi, undefined), 64); // invalid values are dropped, not zeroed

export function sanitize(o, newDevice) {
  const src = isObj(o) ? o : {};
  const p = isObj(src.prefs) ? src.prefs : {};
  const rem = isObj(p.remind) ? p.remind : {};
  const days = Array.isArray(rem.days) ? [...new Set(rem.days.map(d => int(d, -1, 7, -1)).filter(d => d >= 0 && d <= 6))].sort() : [];
  const onb = isObj(src.onb) ? src.onb : {};
  const acc = isObj(src.account) ? src.account : null;
  const lvEntry = (v, id) => (isObj(v) ? { v: int(v.v, 1, maxLv(id), 1), at: ts(v.at) } : undefined);
  return {
    v: 2,
    device: typeof src.device === 'string' && RE.device.test(src.device) ? src.device : newDevice(),
    prefs: {
      lang: LANGS.includes(p.lang) ? p.lang : 'ru',
      mute: bool(p.mute),
      goal: [2, 3, 5].includes(p.goal) ? p.goal : 3,
      calm: bool(p.calm),
      auto: map(p.auto, gameOk, v => (typeof v === 'boolean' ? v : undefined), 64),
      remind: { days, time: typeof rem.time === 'string' && RE.time.test(rem.time) ? rem.time : '19:00' },
      placeHide: bool(p.placeHide),
      at: ts(p.at),
    },
    onb: { done: bool(onb.done), at: ts(onb.at) },
    xp: counter(src.xp, 1e9),
    days: map(src.days, k => RE.day.test(k), v => counter(v, 1e7), 5000),
    sess: map(src.sess, k => RE.day.test(k), v => counter(v, 1000), 5000),
    plays: map(src.plays, gameOk, v => counter(v, 1e7), 64),
    lv: map(src.lv, gameOk, lvEntry, 64),
    first: map(src.first, gameOk, lvEntry, 64),
    last: map(src.last, gameOk, (v, id) => (isObj(v) ? { score: int(v.score, 0, 1e7, 0), acc: int(v.acc, 0, 100, 0), lv: int(v.lv, 1, maxLv(id), 1), spa: real(v.spa, 0, 3600), at: ts(v.at) } : undefined), 64),
    top: map(src.top, gameOk, (v, id) => int(v, 1, maxLv(id), undefined), 64),
    best: map(src.best, gameOk, v => int(v, 0, 1e7, undefined), 64),
    puzzle: map(src.puzzle, k => RE.day.test(k), v => int(v, 0, 86400, undefined), 5000),
    course: map(src.course, k => RE.course.test(k), v => (v ? 1 : undefined), 200),
    duel: map(src.duel, k => RE.code.test(k), v => int(v, 0, 1e7, undefined), 500),
    badges: map(src.badges, k => RE.badge.test(k), v => (isObj(v) ? { at: ts(v.at) } : undefined), 50),
    place: map(src.place, k => DIRS.includes(k), v => (isObj(v) ? { tier: int(v.tier, 0, 6, 0), lv: int(v.lv, 1, 99, 1), at: ts(v.at) } : undefined), 4),
    dirs: map(src.dirs, k => RE.day.test(k), v => map(v, k => DIRS.includes(k), x => (x ? 1 : undefined), 4), 5000),
    trained: typeof src.trained === 'string' && RE.day.test(src.trained) ? src.trained : '',
    account: acc && typeof acc.email === 'string' && RE.email.test(acc.email) && typeof acc.token === 'string' && RE.token.test(acc.token)
      ? { email: acc.email, token: acc.token, syncedAt: ts(acc.syncedAt) } : null,
  };
}

export const PATTERNS = RE;
