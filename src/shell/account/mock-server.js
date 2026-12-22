// Demo "server" for the accounts and online prototype (teams ID and SO, tasks ID-3, SO-2).
// Lives in this browser's localStorage but mirrors the real API contract (docs/api.md):
// async calls, error codes, revisions that protect against concurrent writes.
// The real service (2027) must implement the same interface — then the screens need no changes.
// Security behaviour a real server must keep (docs/security.md): cryptographic codes and tokens, only hashes stored,
// expiring codes and sessions, attempt and send limits, size limits, server-side validation of everything it stores.
import { validateDuelResult } from '../duel.js';
import { normalize } from '../state.js';

export const SERVER_KEY = 'zerde-mock-server';
const CODE_TTL = 10 * 60 * 1000, RESEND = 60 * 1000, MAX_TRIES = 5, CODES_PER_DAY = 10;
const SESSION_TTL = 30 * 24 * 3600 * 1000, MAX_SESSIONS = 10, MAX_PROGRESS = 512 * 1024, BOARD_TOP = 20, BOARD_MAX = 1000;

// Addresses: Unicode-normalized, trimmed, lower case; no spaces, quotes or angle brackets
export const normEmail = e => String(e ?? '').normalize('NFKC').trim().toLowerCase();
const emailOk = e => e.length <= 120 && /^[^\s@<>"'`]{1,64}@[^\s@<>"'`]{1,100}\.[^\s@<>"'`.]{2,20}$/.test(e);
const fnv = s => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16); };
const hex = bytes => [...bytes].map(b => b.toString(16).padStart(2, '0')).join('');
const sameHex = (a, b) => { if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
const isObj = x => x !== null && typeof x === 'object' && !Array.isArray(x);

export class MockServer {
  // rand: only for tests (deterministic codes); otherwise the browser's cryptographic generator is used
  constructor(storage, { now = () => Date.now(), rand = null } = {}) {
    this.storage = storage; this.now = now; this.rand = rand;
  }
  _bytes(n) {
    if (!this.rand && typeof crypto !== 'undefined' && crypto.getRandomValues) return crypto.getRandomValues(new Uint8Array(n));
    const r = this.rand || Math.random;
    return Uint8Array.from({ length: n }, () => Math.floor(r() * 256));
  }
  // 6-digit code without modulo bias
  _code() {
    for (;;) {
      const b = this._bytes(4), x = ((b[0] << 24) | (b[1] << 16) | (b[2] << 8) | b[3]) >>> 0;
      if (x < 4294000000) return String(100000 + (x % 900000));
    }
  }
  async _hash(s) {
    if (typeof crypto !== 'undefined' && crypto.subtle && crypto.subtle.digest) {
      try { return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))); } catch (e) { /* insecure context */ }
    }
    return 'fnv' + fnv(s); // fallback where SubtleCrypto is unavailable (demo only)
  }
  _db() {
    let db = null;
    try { db = JSON.parse(this.storage.getItem(SERVER_KEY)); } catch (e) { db = null; }
    if (!isObj(db) || db.v !== 2) db = { v: 2 };
    for (const k of ['users', 'codes', 'sent', 'sessions', 'boards']) if (!isObj(db[k])) db[k] = {};
    return db;
  }
  _save(db) { this.storage.setItem(SERVER_KEY, JSON.stringify(db)); }
  async _session(db, token) {
    if (typeof token !== 'string' || !/^tk_[a-f0-9]{32}$/.test(token)) return null;
    const key = await this._hash(token), s = db.sessions[key];
    if (!isObj(s)) return null;
    if (this.now() - s.at > SESSION_TTL) { delete db.sessions[key]; this._save(db); return null; }
    return { key, email: s.email, user: db.users[s.email] || null };
  }

  // POST /auth/code
  async requestCode(email) {
    email = normEmail(email);
    if (!emailOk(email)) return { ok: false, error: 'email' };
    const db = this._db(), t = this.now();
    const sent = (Array.isArray(db.sent[email]) ? db.sent[email] : []).filter(x => typeof x === 'number' && t - x < 24 * 3600 * 1000);
    const last = sent[sent.length - 1];
    // at most once a minute and 10 a day per address — even if the previous code was used (stops email bombing)
    if (last && t - last < RESEND) return { ok: false, error: 'rate', retryIn: RESEND - (t - last) };
    if (sent.length >= CODES_PER_DAY) return { ok: false, error: 'rate', retryIn: 24 * 3600 * 1000 - (t - sent[0]) };
    sent.push(t); db.sent[email] = sent;
    const code = this._code(), salt = hex(this._bytes(16));
    db.codes[email] = { h: await this._hash(`${salt}:${email}:${code}`), salt, at: t, tries: 0 };
    this._save(db);
    return { ok: true, demoCode: code }; // a real server emails the code and never returns it
  }

  // POST /auth/verify
  async verify(email, code) {
    email = normEmail(email);
    const db = this._db(), c = db.codes[email], t = this.now();
    if (!isObj(c)) return { ok: false, error: 'code' };
    if (t - c.at > CODE_TTL) { delete db.codes[email]; this._save(db); return { ok: false, error: 'expired' }; }
    if (c.tries >= MAX_TRIES) return { ok: false, error: 'attempts' };
    const given = String(code ?? '').replace(/\s+/g, '');
    if (!/^\d{6}$/.test(given) || !sameHex(c.h, await this._hash(`${c.salt}:${email}:${given}`))) { c.tries++; this._save(db); return { ok: false, error: 'code' }; }
    delete db.codes[email];
    if (!isObj(db.users[email])) db.users[email] = { email, created: t, progress: null, rev: 0 };
    const token = 'tk_' + hex(this._bytes(16)); // 128 random bits; only its hash is stored
    db.sessions[await this._hash(token)] = { email, at: t };
    const mine = Object.entries(db.sessions).filter(([, s]) => s.email === email).sort((a, b) => a[1].at - b[1].at);
    for (const [k] of mine.slice(0, Math.max(0, mine.length - MAX_SESSIONS))) delete db.sessions[k];
    this._save(db);
    return { ok: true, token, email };
  }

  // POST /auth/logout
  async logout(token) { const db = this._db(), s = await this._session(db, token); if (s) { delete db.sessions[s.key]; this._save(db); } return { ok: true }; }

  // DELETE /account — removes the user, all their sessions and stored progress (ID-5)
  async deleteAccount(token) {
    const db = this._db(), s = await this._session(db, token);
    if (!s) return { ok: false, error: 'auth' };
    delete db.users[s.email];
    for (const k of Object.keys(db.sessions)) if (db.sessions[k].email === s.email) delete db.sessions[k];
    this._save(db);
    return { ok: true };
  }

  // GET /progress
  async getProgress(token) {
    const db = this._db(), s = await this._session(db, token);
    if (!s || !s.user) return { ok: false, error: 'auth' };
    return { ok: true, data: s.user.progress, rev: s.user.rev };
  }

  // PUT /progress (If-Match: rev) — the server stores only validated data of bounded size
  async putProgress(token, data, rev) {
    const db = this._db(), s = await this._session(db, token);
    if (!s || !s.user) return { ok: false, error: 'auth' };
    if (rev !== s.user.rev) return { ok: false, error: 'conflict', rev: s.user.rev };
    if (!isObj(data) || data.v !== 2) return { ok: false, error: 'format' };
    let raw;
    try { raw = JSON.stringify(data); } catch (e) { return { ok: false, error: 'format' }; }
    if (raw.length > MAX_PROGRESS) return { ok: false, error: 'too_large' };
    const clean = normalize(data); delete clean.account; // never keep sign-in data inside progress
    s.user.progress = clean; s.user.rev++;
    this._save(db);
    return { ok: true, rev: s.user.rev };
  }

  // POST /duels/{code}/results — the server validates the result itself (SO-3)
  async submitDuel(result, player) {
    const v = validateDuelResult(result);
    if (!v.ok) return { ok: false, error: 'rejected', reason: v.reason };
    if (typeof player !== 'string' || !/^d[a-z0-9]{8}$/.test(player)) return { ok: false, error: 'rejected', reason: 'player' };
    const db = this._db(), code = v.d.code, b = isObj(db.boards[code]) ? db.boards[code] : (db.boards[code] = {});
    const prev = b[player];
    if (!isObj(prev) || result.score > prev.score) b[player] = { score: result.score, acc: result.acc, at: this.now() };
    const rows = Object.entries(b);
    if (rows.length > BOARD_MAX) { rows.sort((x, y) => y[1].score - x[1].score); for (const [k] of rows.slice(BOARD_MAX)) delete b[k]; }
    this._save(db);
    return { ok: true };
  }

  // GET /duels/{code}/results
  async board(code) {
    const db = this._db(), b = isObj(db.boards[code]) ? db.boards[code] : {};
    const rows = Object.entries(b).filter(([p, r]) => /^d[a-z0-9]{8}$/.test(p) && isObj(r))
      .map(([player, r]) => ({ player, score: r.score | 0, acc: r.acc | 0, at: r.at | 0 }))
      .sort((x, y) => y.score - x.score || y.acc - x.acc || x.at - y.at).slice(0, BOARD_TOP);
    return { ok: true, rows };
  }
}

// Safe auto-names for leaderboards: no user-typed text, so nothing to moderate
const ADJ = {
  ru: ['Быстрый', 'Зоркий', 'Смелый', 'Ясный', 'Точный', 'Тихий', 'Ловкий', 'Мудрый'],
  en: ['Swift', 'Keen', 'Bold', 'Clear', 'Sharp', 'Calm', 'Nimble', 'Wise'],
};
const ANIMAL = {
  ru: ['беркут', 'барс', 'сокол', 'тулпар', 'архар', 'филин', 'лис', 'журавль'],
  en: ['eagle', 'leopard', 'falcon', 'steed', 'argali', 'owl', 'fox', 'crane'],
};
export function autoName(player, lang = 'ru') {
  const h = parseInt(fnv(player), 16), l = ADJ[lang] ? lang : 'ru';
  return `${ADJ[l][h % 8]} ${ANIMAL[l][(h >>> 3) % 8]} ${10 + ((h >>> 6) % 90)}`;
}
