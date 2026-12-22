// Storage v2 (teams PL and ID, tasks PL-8, ID-4, ID-5).
// Schema — docs/data-model.md. Rules:
//  • counters (xp, days, sessions, plays) are per device: {deviceId: n}; total = sum over devices;
//    merge takes the max per device (G-counter) — sync neither loses nor doubles anything;
//  • level and "last result" — the later write wins (field at);
//  • records — max, daily puzzle time — min, first game and badges — earliest write.
// The v1 key ("zerde-v1") is not deleted on migration — rollback stays possible.
import { dayKey } from '../shared/util.js';
import { LANGS } from '../shared/i18n.js';
import { sanitize } from './sanitize.js';

export const KEY = 'zerde-v2';
export const KEY_V1 = 'zerde-v1';
export const VERSION = 2;

// Random id of this device. Uses the browser's cryptographic generator when available (ids must not collide or be guessable).
export function newDeviceId(rand) {
  const abc = 'abcdefghijkmnpqrstuvwxyz23456789'; // 32 symbols → 40 bits
  let s = 'd';
  if (!rand && typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const b = crypto.getRandomValues(new Uint8Array(8));
    for (let i = 0; i < 8; i++) s += abc[b[i] & 31];
    return s;
  }
  rand = rand || Math.random;
  for (let i = 0; i < 8; i++) s += abc[Math.floor(rand() * abc.length)];
  return s;
}

export function fresh(device = newDeviceId()) {
  return {
    v: VERSION, device,
    prefs: { lang: 'ru', mute: false, goal: 3, calm: false, auto: {}, remind: { days: [], time: '19:00' }, at: 0 },
    onb: { done: false, at: 0 },
    xp: {}, days: {}, sess: {}, plays: {},
    lv: {}, first: {}, last: {}, top: {}, best: {},
    puzzle: {}, course: {}, duel: {}, badges: {}, place: {}, dirs: {},
    trained: '',
    account: null, // local only: {email, token, syncedAt}; never sent to the "server"
  };
}

// ── per-device counters ─────────────────────────────────────────────
export function gsum(o) { let n = 0; if (o) for (const k in o) n += +o[k] || 0; return n; }
export function ginc(S, field, key, n = 1) {
  if (key == null) { S[field][S.device] = (S[field][S.device] || 0) + n; return; }
  const m = S[field][key] || (S[field][key] = {});
  m[S.device] = (m[S.device] || 0) + n;
}

// ── reading ─────────────────────────────────────────────────────────
export const xpTotal = S => gsum(S.xp);
export const dayXp = (S, k) => gsum(S.days[k]);
export const sessN = (S, k) => gsum(S.sess[k]);
export const playsN = (S, id) => gsum(S.plays[id]);
export const totalPlays = S => Object.keys(S.plays).reduce((a, id) => a + playsN(S, id), 0);
export const lvOf = (S, id) => (S.lv[id] ? S.lv[id].v : 0);
export const firstOf = (S, id) => (S.first[id] ? S.first[id].v : null);

// ── writing ─────────────────────────────────────────────────────────
export function setLv(S, id, v, at = Date.now()) { S.lv[id] = { v, at }; }
export function setPref(S, k, v, at = Date.now()) { S.prefs[k] = v; S.prefs.at = at; }

// ── migration from v1 ───────────────────────────────────────────────
export function migrateV1(o, device = newDeviceId(), now = Date.now()) {
  const S = fresh(device);
  const num = x => (Number.isFinite(+x) ? +x : 0);
  S.prefs = {
    lang: LANGS.includes(o.lang) ? o.lang : 'ru', mute: !!o.mute, goal: [2, 3, 5].includes(o.goal) ? o.goal : 3,
    calm: !!o.calm, auto: { ...(o.auto || {}) }, remind: { days: [], time: '19:00' }, at: now,
  };
  S.onb = { done: !!o.onb, at: o.onb ? now : 0 };
  if (num(o.xp)) S.xp[device] = num(o.xp);
  for (const k in o.days || {}) if (num(o.days[k])) S.days[k] = { [device]: num(o.days[k]) };
  for (const k in o.sess || {}) if (num(o.sess[k])) S.sess[k] = { [device]: num(o.sess[k]) };
  for (const id in o.plays || {}) if (num(o.plays[id])) S.plays[id] = { [device]: num(o.plays[id]) };
  for (const id in o.lv || {}) if (num(o.lv[id])) S.lv[id] = { v: num(o.lv[id]), at: now };
  // v1 did not store when the first game happened: use 0 — "earlier than any new write"
  for (const id in o.first || {}) if (o.first[id] != null) S.first[id] = { v: num(o.first[id]), at: 0 };
  for (const id in o.top || {}) if (num(o.top[id])) S.top[id] = num(o.top[id]);
  for (const id in o.best || {}) if (num(o.best[id])) S.best[id] = num(o.best[id]);
  for (const k in o.puzzle || {}) if (o.puzzle[k] != null) S.puzzle[k] = num(o.puzzle[k]);
  for (const n in o.course || {}) if (o.course[n]) S.course['loci.' + n] = 1;
  for (const c in o.duel || {}) if (o.duel[c] != null) S.duel[c] = num(o.duel[c]);
  S.trained = typeof o.trained === 'string' ? o.trained : '';
  return sanitize(S, () => device);
}

// Bring any loaded object to the full, validated v2 schema (unknown fields dropped, values checked — sanitize.js)
export function normalize(o) { return sanitize(o, () => newDeviceId()); }

// ── load and save ───────────────────────────────────────────────────
// storage — an object with getItem/setItem/removeItem (localStorage or a stub in tests)
export function load(storage, { now = Date.now(), rand = Math.random } = {}) {
  let raw = null;
  try { raw = storage.getItem(KEY); } catch (e) { /* storage unavailable */ }
  if (raw) {
    try {
      const o = JSON.parse(raw);
      if (o && o.v === VERSION) return { S: normalize(o), from: 'v2' };
    } catch (e) { /* corrupted — a copy is saved below */ }
    try { storage.setItem(KEY + '-broken-' + now, raw); } catch (e) { /* out of space */ }
  }
  let v1 = null;
  try { v1 = JSON.parse(storage.getItem(KEY_V1)); } catch (e) { v1 = null; }
  if (v1 && v1.v === 1) {
    const S = migrateV1(v1, newDeviceId(rand), now);
    save(storage, S);
    return { S, from: 'v1' };
  }
  return { S: fresh(newDeviceId(rand)), from: raw ? 'broken' : 'new' };
}

export function save(storage, S) {
  try { storage.setItem(KEY, JSON.stringify(S)); return true; } catch (e) { return false; }
}

// ── merging two states (sync, ID-4) ─────────────────────────────────
const maxMap = (a = {}, b = {}) => { const r = { ...a }; for (const k in b) r[k] = Math.max(r[k] ?? -Infinity, b[k]); return r; };
const minMap = (a = {}, b = {}) => { const r = { ...a }; for (const k in b) r[k] = r[k] == null ? b[k] : Math.min(r[k], b[k]); return r; };
const gMerge = (a = {}, b = {}) => maxMap(a, b);
const gMap = (a = {}, b = {}) => { const r = {}; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) r[k] = gMerge(a[k], b[k]); return r; };
const lwwMap = (a = {}, b = {}) => {
  const r = { ...a };
  for (const k in b) {
    const x = r[k], y = b[k];
    if (!x || y.at > x.at || (y.at === x.at && JSON.stringify(y) > JSON.stringify(x))) r[k] = y;
  }
  return r;
};
const earliestMap = (a = {}, b = {}) => {
  const r = { ...a };
  for (const k in b) {
    const x = r[k], y = b[k];
    if (!x || y.at < x.at || (y.at === x.at && JSON.stringify(y) < JSON.stringify(x))) r[k] = y;
  }
  return r;
};
const orMap2 = (a = {}, b = {}) => { const r = {}; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) r[k] = maxMap(a[k], b[k]); return r; };
const pickPrefs = (a, b) => (b.at > a.at || (b.at === a.at && JSON.stringify(b) > JSON.stringify(a)) ? b : a);

// Commutative, associative and idempotent on data; device and account come from the local state.
export function merge(local, remote) {
  const a = normalize(local), b = normalize(remote);
  const minAt = (x, y) => (x && y ? Math.min(x, y) : x || y || 0);
  return {
    v: VERSION, device: a.device,
    prefs: pickPrefs(a.prefs, b.prefs),
    onb: { done: a.onb.done || b.onb.done, at: minAt(a.onb.at, b.onb.at) },
    xp: gMerge(a.xp, b.xp), days: gMap(a.days, b.days), sess: gMap(a.sess, b.sess), plays: gMap(a.plays, b.plays),
    lv: lwwMap(a.lv, b.lv), first: earliestMap(a.first, b.first), last: lwwMap(a.last, b.last),
    top: maxMap(a.top, b.top), best: maxMap(a.best, b.best),
    puzzle: minMap(a.puzzle, b.puzzle), course: maxMap(a.course, b.course), duel: maxMap(a.duel, b.duel),
    badges: earliestMap(a.badges, b.badges), place: lwwMap(a.place, b.place), dirs: orMap2(a.dirs, b.dirs),
    trained: a.trained > b.trained ? a.trained : b.trained,
    account: a.account,
  };
}

// Data for the "server" and for user export: without the sign-in token
export function publicCopy(S) { const c = JSON.parse(JSON.stringify(S)); delete c.account; return c; }

// ── "My data" (ID-5) ────────────────────────────────────────────────
export function exportJson(S, meta = {}) {
  return JSON.stringify({ app: 'zerde', exported: new Date().toISOString(), ...meta, data: publicCopy(S) }, null, 2);
}
// Delete everything the app stores in this browser (keys prefixed with zerde)
export function wipeAll(storage) {
  const keys = [];
  try { for (let i = 0; i < storage.length; i++) { const k = storage.key(i); if (k && k.startsWith('zerde')) keys.push(k); } } catch (e) { /* no access */ }
  for (const k of keys) { try { storage.removeItem(k); } catch (e) { /* skip */ } }
  return keys;
}

export const today = () => dayKey();
