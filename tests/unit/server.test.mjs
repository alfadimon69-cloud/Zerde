// Прототип аккаунтов, синхронизации и таблицы дуэлей (команды ID, SO)
import test from 'node:test';
import assert from 'node:assert/strict';
import { memStorage, lcg } from './helpers.mjs';
import { MockServer, autoName } from '../../src/shell/account/mock-server.js';
import { syncProgress } from '../../src/shell/account/sync.js';
import { fresh, ginc, setLv, xpTotal, lvOf } from '../../src/shell/state.js';
import { pointsFor } from '../../src/shell/stair.js';

function srv() { let t = 1_000_000; const s = new MockServer(memStorage(), { now: () => t, rand: lcg(9) }); s.tick = ms => { t += ms; }; return s; }

test('вход по коду: проверка почты, частота, попытки, срок', async () => {
  const s = srv();
  assert.equal((await s.requestCode('not-an-email')).error, 'email');
  const r = await s.requestCode('Ainur@Mail.kz');
  assert.ok(r.ok && /^\d{6}$/.test(r.demoCode));
  assert.equal((await s.requestCode('ainur@mail.kz')).error, 'rate', 'повторный код не чаще раза в минуту');
  for (let i = 0; i < 5; i++) assert.equal((await s.verify('ainur@mail.kz', '000000')).error, 'code');
  assert.equal((await s.verify('ainur@mail.kz', r.demoCode)).error, 'attempts', 'после 5 ошибок код блокируется');
  s.tick(61_000);
  const r2 = await s.requestCode('ainur@mail.kz');
  s.tick(11 * 60_000);
  assert.equal((await s.verify('ainur@mail.kz', r2.demoCode)).error, 'expired');
  s.tick(61_000);
  const r3 = await s.requestCode('ainur@mail.kz');
  const v = await s.verify(' AINUR@mail.kz ', r3.demoCode);
  assert.ok(v.ok && v.token.startsWith('tk_')); assert.equal(v.email, 'ainur@mail.kz');
  assert.equal((await s.verify('ainur@mail.kz', r3.demoCode)).error, 'code', 'код одноразовый');
  assert.equal((await s.requestCode('ainur@mail.kz')).error, 'rate', 'лимит отправки действует и после входа');
  assert.equal((await s.getProgress('tk_wrong')).error, 'auth');
  await s.logout(v.token);
  assert.equal((await s.getProgress(v.token)).error, 'auth');
});

async function login(s, email) { const r = await s.requestCode(email); return (await s.verify(email, r.demoCode)).token; }

test('ревизии защищают от одновременной записи', async () => {
  const s = srv(), tk = await login(s, 'a@b.kz');
  const g = await s.getProgress(tk);
  assert.equal(g.rev, 0); assert.equal(g.data, null);
  assert.ok((await s.putProgress(tk, fresh('dx'), 0)).ok);
  assert.equal((await s.putProgress(tk, fresh('dx'), 0)).error, 'conflict');
  assert.equal((await s.putProgress(tk, { v: 1 }, 1)).error, 'format');
});

test('два устройства сходятся к одному прогрессу без потерь', async () => {
  const s = srv(), tk = await login(s, 'a@b.kz');
  const A = fresh('daaaaaaaa'), B = fresh('dbbbbbbbb');
  ginc(A, 'xp', null, 100); setLv(A, 'digits', 6, 100); A.best.digits = 120;
  ginc(B, 'xp', null, 40); setLv(B, 'digits', 9, 200); setLv(B, 'speed', 4, 50); B.best.digits = 90;
  A.account = { email: 'a@b.kz', token: tk };
  const a1 = await syncProgress(A, s, tk); assert.ok(a1.ok);
  const b1 = await syncProgress(B, s, tk); assert.ok(b1.ok);
  const a2 = await syncProgress(a1.state, s, tk);
  for (const S of [b1.state, a2.state]) {
    assert.equal(xpTotal(S), 140); assert.equal(lvOf(S, 'digits'), 9); assert.equal(lvOf(S, 'speed'), 4); assert.equal(S.best.digits, 120);
  }
  assert.equal(a2.state.device, 'daaaaaaaa'); assert.equal(b1.state.device, 'dbbbbbbbb');
  const stored = JSON.stringify((await s.getProgress(tk)).data);
  assert.ok(!stored.includes(tk), 'токен не уходит на сервер');
  // повторная синхронизация ничего не удваивает
  const a3 = await syncProgress(a2.state, s, tk);
  assert.equal(xpTotal(a3.state), 140);
});

test('таблица дуэли: сервер проверяет результаты, хранит лучший', async () => {
  const s = srv(), p = pointsFor(6);
  assert.ok((await s.submitDuel({ code: 'QS6-4821', score: 10 * p, acc: 90, n: 11, ms: 45000 }, 'daaaaaaaa')).ok);
  assert.ok((await s.submitDuel({ code: 'QS6-4821', score: 5 * p, acc: 70, n: 7, ms: 45000 }, 'daaaaaaaa')).ok);
  assert.ok((await s.submitDuel({ code: 'QS6-4821', score: 12 * p, acc: 95, n: 13, ms: 45000 }, 'dbbbbbbbb')).ok);
  const bad = await s.submitDuel({ code: 'QS6-4821', score: 9999, acc: 100, n: 99, ms: 45000 }, 'dcccccccc');
  assert.equal(bad.error, 'rejected'); assert.equal(bad.reason, 'score');
  assert.equal((await s.submitDuel({ code: 'QS6-4821', score: 0, acc: 0, n: 1 }, '<script>')).reason, 'player');
  const b = await s.board('QS6-4821');
  assert.deepEqual(b.rows.map(r => [r.player, r.score]), [['dbbbbbbbb', 12 * p], ['daaaaaaaa', 10 * p]]);
});

test('автоимена: детерминированы, на двух языках, без ввода пользователя', () => {
  assert.equal(autoName('daaaaaaaa', 'ru'), autoName('daaaaaaaa', 'ru'));
  for (const l of ['ru', 'en']) assert.match(autoName('dbbbbbbbb', l), /^\S+ \S+ \d{2}$/u);
  assert.notEqual(autoName('daaaaaaaa'), autoName('dbbbbbbbb'));
});

test('удаление аккаунта убирает пользователя, сессии и прогресс на сервере', async () => {
  const s = srv(), tk = await login(s, 'del@zerde.kz');
  assert.ok((await s.putProgress(tk, fresh('dx'), 0)).ok);
  assert.ok((await s.deleteAccount(tk)).ok);
  assert.equal((await s.getProgress(tk)).error, 'auth');
  assert.equal((await s.deleteAccount(tk)).error, 'auth');
  s.tick(61_000);
  const tk2 = await login(s, 'del@zerde.kz');
  assert.equal((await s.getProgress(tk2)).data, null, 'после удаления — пустой аккаунт');
});

test('безопасность демо-сервера: токены и коды хранятся только хешами, сессии истекают', async () => {
  let t = 1_000_000; const store = memStorage();
  const s = new MockServer(store, { now: () => t }); // без rand — криптографический генератор
  const r = await s.requestCode('safe@zerde.kz');
  assert.match(r.demoCode, /^\d{6}$/);
  const v = await s.verify('safe@zerde.kz', r.demoCode);
  assert.match(v.token, /^tk_[a-f0-9]{32}$/, '128 случайных бит');
  const raw = store.getItem('zerde-mock-server');
  assert.ok(!raw.includes(v.token) && !raw.includes(r.demoCode), 'в базе нет токена и кода в открытом виде');
  assert.ok((await s.getProgress(v.token)).ok);
  t += 31 * 24 * 3600 * 1000;
  assert.equal((await s.getProgress(v.token)).error, 'auth', 'сессия старше 30 дней недействительна');
  assert.equal((await s.getProgress('tk_' + '0'.repeat(32))).error, 'auth');
  assert.equal((await s.getProgress({ toString: () => v.token })).error, 'auth', 'токен только строкой');
});

test('лимиты: 10 кодов в сутки на адрес, размер прогресса, адрес с опасными символами', async () => {
  const s = srv();
  for (let i = 0; i < 10; i++) { assert.ok((await s.requestCode('lim@zerde.kz')).ok, `код ${i + 1}`); s.tick(61_000); }
  assert.equal((await s.requestCode('lim@zerde.kz')).error, 'rate', '11-й код за сутки — отказ');
  for (const bad of ['a@b', '<a>@b.kz', 'a b@c.kz', '"x"@y.kz', 'x@y.k', 'x'.repeat(130) + '@y.kz']) assert.equal((await s.requestCode(bad)).error, 'email', bad);
  const tk = await login(s, 'big@zerde.kz');
  const big = fresh('dbigbig00'); big.days = Object.fromEntries(Array.from({ length: 20000 }, (_, i) => [`2026-01-${String(i % 28 + 1).padStart(2, '0')}x${i}`, { dbigbig00: 1 }]));
  assert.equal((await s.putProgress(tk, big, 0)).error, 'too_large');
  const evil = { ...fresh('devil0000'), best: { digits: '<img src=x onerror=alert(1)>' }, account: { email: 'a@b.kz', token: 'tk_' + 'a'.repeat(32) }, junk: 'x' };
  assert.ok((await s.putProgress(tk, evil, 0)).ok);
  const stored = (await s.getProgress(tk)).data;
  assert.equal(stored.best.digits, undefined); assert.equal(stored.account, undefined); assert.equal(stored.junk, undefined);
});

test('таблица дуэли отдаёт только проверенные строки, даже если база испорчена', async () => {
  const store = memStorage(); const s = new MockServer(store, { rand: lcg(1) });
  await s.submitDuel({ code: 'QS6-4821', score: 0, acc: 0, n: 1 }, 'dgood0000');
  const db = JSON.parse(store.getItem('zerde-mock-server'));
  db.boards['QS6-4821']['<script>'] = { score: 999 }; db.boards['QS6-4821'].devil0000 = { score: '<b>1</b>', acc: 'x' }; db.boards['QS6-4821'].dbad00000 = 'oops';
  store.setItem('zerde-mock-server', JSON.stringify(db));
  const rows = (await s.board('QS6-4821')).rows;
  assert.deepEqual(rows.map(r => r.player).sort(), ['devil0000', 'dgood0000']);
  for (const r of rows) for (const k of ['score', 'acc', 'at']) assert.equal(typeof r[k], 'number');
});
