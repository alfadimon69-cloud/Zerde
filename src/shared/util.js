// Small helpers (team PL)
import { curLang } from './i18n.js';
export function $(s) { return document.querySelector(s); }
export function h(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
export function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
export function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
export function pad(n) { return String(n).padStart(2, '0'); }
export function dayKey(d = new Date()) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
export function parseDay(k) { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); }
export function daySeed(k) { return +k.replace(/-/g, ''); }
export function clock(ms) { const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}:${pad(s % 60)}`; }
export function fmt(n, l) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, (l || curLang()) === 'en' ? ',' : '\u00a0'); }
export function money(v, l) { return (l || curLang()) === 'en' ? '$' + fmt(v, 'en') : fmt(v, l) + '\u00a0₸'; }
export function dec(x, l) { const s = (Math.round(x * 10) / 10).toFixed(1).replace(/\.0$/, ''); return (l || curLang()) === 'en' ? s : s.replace('.', ','); }
