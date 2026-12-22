// Online features behind flags (teams ID and SO): sign-in by code, sync, duel leaderboard.
// The server is a demo (mock-server.js). Switching to a real service = another object with the same interface.
import { app } from '../ctx.js';
import { esc } from '../../shared/util.js';
import { t, curLang } from '../../shared/i18n.js';
import { MockServer, autoName } from './mock-server.js';
import { syncProgress } from './sync.js';
import { track } from '../analytics.js';

let server = null;
export function getServer() { if (!server) server = new MockServer(app.storage); return server; }
export function setServer(s) { server = s; } // for tests and the future real API

export async function duelBoard(sum, el) {
  if (!el) return;
  const srv = getServer(), S = app.S;
  const res = await srv.submitDuel({ code: sum.duel.code, score: sum.score, acc: sum.acc, n: sum.n, ms: sum.ms }, S.device);
  track('duel_submit', { ok: res.ok, reason: res.reason || '' });
  const b = await srv.board(sum.duel.code);
  // rows come from a server: keep only well-formed ones and coerce numbers before they meet HTML
  const rows = (Array.isArray(b && b.rows) ? b.rows : []).filter(r => r && typeof r.player === 'string' && /^d[a-z0-9]{8}$/.test(r.player))
    .slice(0, 50).map(r => ({ player: r.player, score: Math.max(0, Math.round(+r.score) || 0), acc: Math.min(100, Math.max(0, Math.round(+r.acc) || 0)) }));
  let html = `<h3>${esc(t('boardTitle'))}</h3>`;
  if (!res.ok) html += `<p class="derr">${esc(t('boardRejected', { r: String(res.reason || '').replace(/[^a-z_]/g, '').slice(0, 20) }))}</p>`;
  const me = rows.findIndex(r => r.player === S.device);
  if (me >= 0) html += `<p class="bplace"><b>${esc(t('boardPlace', { n: me + 1, m: rows.length }))}</b></p>`;
  if (rows.length <= 1 && (!rows.length || rows[0].player === S.device)) html += `<p class="sub">${esc(t('boardEmpty'))}</p>`;
  html += `<ol class="brows">${rows.map(r => `<li class="${r.player === S.device ? 'me' : ''}"><span>${esc(autoName(r.player, curLang()))}${r.player === S.device ? ` · ${esc(t('boardYou'))}` : ''}</span><b>${esc(String(r.score))}</b><small>${esc(String(r.acc))}%</small></li>`).join('')}</ol>`;
  if (el.isConnected) el.innerHTML = html;
}

// ── account ─────────────────────────────────────────────────────────
export async function requestCode(email) {
  const r = await getServer().requestCode(email);
  track('account_code', { ok: r.ok, error: r.error || '' });
  return r;
}
export async function verifyCode(email, code) {
  const r = await getServer().verify(email, code);
  track('account_verify', { ok: r.ok, error: r.error || '' });
  if (r.ok) { app.S.account = { email: r.email, token: r.token, syncedAt: 0 }; app.save(); }
  return r;
}
export async function syncNow() {
  const S = app.S;
  if (!S.account) return { ok: false, error: 'auth' };
  const r = await syncProgress(S, getServer(), S.account.token);
  track('account_sync', { ok: r.ok, error: r.error || '' });
  if (r.ok) { r.state.account = { ...S.account, syncedAt: Date.now() }; app.S = r.state; app.save(); }
  else if (r.error === 'auth') { S.account = null; app.save(); }
  return r;
}
export async function deleteAccount() {
  const S = app.S;
  if (!S.account) return { ok: false, error: 'auth' };
  const r = await getServer().deleteAccount(S.account.token);
  track('account_delete', { ok: r.ok });
  if (r.ok || r.error === 'auth') { S.account = null; app.save(); }
  return r;
}

export async function logout() {
  const S = app.S;
  if (S.account) await getServer().logout(S.account.token);
  S.account = null; app.save();
  track('account_logout', {});
}
