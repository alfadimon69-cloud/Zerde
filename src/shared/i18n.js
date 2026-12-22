// Texts and languages (teams PL and CT). Source — content/*.json, edited by team CT.
import STR from '../content/strings.js';

export const LANGS = ['ru', 'kz', 'en'];
let lang = 'ru';
export function curLang() { return lang; }
export function setLang(l) { lang = LANGS.includes(l) ? l : 'ru'; }

const get = (o, p) => p.split('.').reduce((x, k) => (x == null ? x : x[k]), o);
// Value by path in the current language, falling back to Russian
export function C(p) { const v = get(STR[lang], p); return v == null ? get(STR.ru, p) : v; }
const fill = (s, v) => { for (const x in v) s = s.split('{' + x + '}').join(v[x]); return s; };
// UI string: t('correct'), t('round', {i: 2, n: 8})
export function t(k, v = {}) { const s = C('ui.' + k); return fill(s == null ? k : s, v); }
// For texts a game keeps itself: L({ru, kz, en})
export function L(o) { return o[lang] || o.ru; }
export function gameName(id) { return C(`games.${id}.name`) || id; }
export function gameRule(id) { return C(`games.${id}.rule`) || ''; }
export function tierText(id, i) { return C(`games.${id}.tiers.${i}`) || ''; }
export function tierName(i) { return C('tierNames.' + i) || ''; }
export function catName(c) { return C('cats.' + c) || c; }
export function dirName(d) { return C('dirs.' + d) || d; }
