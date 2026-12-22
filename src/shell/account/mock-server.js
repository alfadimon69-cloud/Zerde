// Demo "server" for the accounts and online prototype (teams ID and SO, tasks ID-3, SO-2).
// Lives in this browser's localStorage but mirrors the real API contract (docs/api.md):
// async calls, error codes, revisions that protect against concurrent writes.
// The real service (2027) must implement the same interface — then the screens need no changes.
import { validateDuelResult } from '../duel.js';

export const SERVER_KEY = 'zerde-mock-server';
const CODE_TTL = 10 * 60 * 1000, RESEND = 60 * 1000, MAX_TRIES = 5, BOARD_TOP = 20;

const emailOk = e => typeof e === 'string' && e.length <= 120 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
const norm = e => String(e).trim().toLowerCase();
const hash = s => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

export class MockServer {
  constructor(storage, { now = () => Date.now(), rand = Math.random } = {}) {
    this.storage = storage; this.now = now; this.rand = rand;
  }
  _db() {
    let db = null;
    try { db = JSON.parse(this.storage.getItem(SERVER_KEY)); } catch (e) { db = null; }
    return db && db.v === 1 ? { sent: {}, ...db } : { v: 1, users: {}, codes: {}, sent: {}, sessions: {}, boards: {} };
  }
  _save(db) { this.storage.setItem(SERVER_KEY, JSON.stringify(db)); }
  _user(db, token) { const s = db.sessions[token]; return s ? db.users[s.email] : null; }

  // POST /auth/code
  async requestCode(email) {
    email = norm(email);
    if (!emailOk(email)) return { ok: false, error: 'email' };
    const db = this._db(), t = this.now(), last = db.sent[email];
    // at most once a minute per address — even if the previous code was already used (stops email bombing)
    if (last && t - last < RESEND) return { ok: false, error: 'rate', retryIn: RESEND - (t - last) };
    db.sent[email] = t;
    const code = String(100000 + Math.floor(this.rand() * 900000));
    db.codes[email] = { h: hash(email + ':' + code), at: t, tries: 0 };
    this._save(db);
    return { ok: true, demoCode: code }; // a real server emails the code and never returns it
  }

  // POST /auth/verify
  async verify(email, code) {
    email = norm(email);
    const db = this._db(), c = db.codes[email], t = this.now();
    if (!c) return { ok: false, error: 'code' };
    if (t - c.at > CODE_TTL) { delete db.codes[email]; this._save(db); return { ok: false, error: 'expired' }; }
    if (c.tries >= MAX_TRIES) return { ok: false, error: 'attempts' };
    if (c.h !== hash(email + ':' + String(code).trim())) { c.tries++; this._save(db); return { ok: false, error: 'code' }; }
    delete db.codes[email];
    if (!db.users[email]) db.users[email] = { email, created: t, progress: null, rev: 0 };
    const token = 'tk_' + hash(email + t + this.rand()).toString(36) + hash(this.rand()).toString(36);
    db.sessions[token] = { email, at: t };
    this._save(db);
    return { ok: true, token, email };
  }

  // POST /auth/logout
  async logout(token) { const db = this._db(); delete db.sessions[token]; this._save(db); return { ok: true }; }

  // DELETE /account — removes the user, all their sessions and stored progress (ID-5)
  async deleteAccount(token) {
    const db = this._db(), s = db.sessions[token];
    if (!s) return { ok: false, error: 'auth' };
    delete db.users[s.email];
    for (const k in db.sessions) if (db.sessions[k].email === s.email) delete db.sessions[k];
    this._save(db);
    return { ok: true };
  }

  // GET /progress
  async getProgress(token) {
    const db = this._db(), u = this._user(db, token);
    if (!u) return { ok: false, error: 'auth' };
    return { ok: true, data: u.progress, rev: u.rev };
  }

  // PUT /progress (If-Match: rev)
  async putProgress(token, data, rev) {
    const db = this._db(), u = this._user(db, token);
    if (!u) return { ok: false, error: 'auth' };
    if (rev !== u.rev) return { ok: false, error: 'conflict', rev: u.rev };
    if (!data || data.v !== 2) return { ok: false, error: 'format' };
    u.progress = data; u.rev++;
    this._save(db);
    return { ok: true, rev: u.rev };
  }

  // POST /duels/{code}/results — the server validates the result itself (SO-3)
  async submitDuel(result, player) {
    const v = validateDuelResult(result);
    if (!v.ok) return { ok: false, error: 'rejected', reason: v.reason };
    if (!player || !/^d[a-z0-9]{8}$/.test(player)) return { ok: false, error: 'rejected', reason: 'player' };
    const db = this._db(), code = v.d.code, b = db.boards[code] || (db.boards[code] = {});
    const prev = b[player];
    if (!prev || result.score > prev.score) b[player] = { score: result.score, acc: result.acc, at: this.now() };
    this._save(db);
    return { ok: true };
  }

  // GET /duels/{code}/results
  async board(code) {
    const db = this._db(), b = db.boards[code] || {};
    const rows = Object.entries(b).map(([player, r]) => ({ player, ...r }))
      .sort((x, y) => y.score - x.score || y.acc - x.acc || x.at - y.at).slice(0, BOARD_TOP);
    return { ok: true, rows };
  }
}

// Safe auto-names for leaderboards: no user-typed text, so nothing to moderate
const ADJ = {
  ru: ['Быстрый', 'Зоркий', 'Смелый', 'Ясный', 'Точный', 'Тихий', 'Ловкий', 'Мудрый'],
  kz: ['Жүйрік', 'Сергек', 'Батыл', 'Айқын', 'Дәл', 'Байсалды', 'Епті', 'Дана'],
  en: ['Swift', 'Keen', 'Bold', 'Clear', 'Sharp', 'Calm', 'Nimble', 'Wise'],
};
const ANIMAL = {
  ru: ['беркут', 'барс', 'сокол', 'тулпар', 'архар', 'филин', 'лис', 'журавль'],
  kz: ['бүркіт', 'барыс', 'сұңқар', 'тұлпар', 'арқар', 'үкі', 'түлкі', 'тырна'],
  en: ['eagle', 'leopard', 'falcon', 'steed', 'argali', 'owl', 'fox', 'crane'],
};
export function autoName(player, lang = 'ru') {
  const h = hash(player), l = ADJ[lang] ? lang : 'ru';
  return `${ADJ[l][h % 8]} ${ANIMAL[l][(h >>> 3) % 8]} ${10 + ((h >>> 6) % 90)}`;
}
