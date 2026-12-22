// Хранилище v2: переезд с v1, загрузка, слияние (команды PL, ID, QA)
import test from 'node:test';
import assert from 'node:assert/strict';
import { memStorage, lcg } from './helpers.mjs';
import * as st from '../../src/shell/state.js';

const V1 = {
  v: 1, lang: 'kz', mute: true, xp: 840, lv: { digits: 7, speed: 9 }, best: { digits: 210 }, plays: { digits: 5, speed: 2 },
  days: { '2026-12-14': 120, '2026-12-15': 80 }, trained: '2026-12-15', puzzle: { '2026-12-15': 95 }, goal: 2, calm: true, onb: true,
  sess: { '2026-12-14': 3, '2026-12-15': 4 }, first: { digits: 3 }, course: { 1: 1, 2: 1 }, duel: { 'QS6-4821': 160 }, auto: { speed: false }, top: { digits: 8 },
};

test('migrateV1 переносит всё без потерь (казахский язык → русский)', () => {
  const S = st.migrateV1(V1, 'dtest0001', 1000);
  assert.equal(S.v, 2); assert.equal(S.device, 'dtest0001');
  assert.deepEqual([S.prefs.lang, S.prefs.mute, S.prefs.goal, S.prefs.calm, S.prefs.auto], ['ru', true, 2, true, { speed: false }]);
  assert.equal(S.onb.done, true);
  assert.equal(st.xpTotal(S), 840);
  assert.equal(st.dayXp(S, '2026-12-14'), 120); assert.equal(st.sessN(S, '2026-12-15'), 4);
  assert.equal(st.playsN(S, 'digits'), 5); assert.equal(st.totalPlays(S), 7);
  assert.equal(st.lvOf(S, 'speed'), 9); assert.equal(st.firstOf(S, 'digits'), 3);
  assert.deepEqual(S.best, { digits: 210 }); assert.deepEqual(S.top, { digits: 8 });
  assert.deepEqual(S.puzzle, { '2026-12-15': 95 }); assert.deepEqual(S.duel, { 'QS6-4821': 160 });
  assert.deepEqual(S.course, { 'loci.1': 1, 'loci.2': 1 }); assert.equal(S.trained, '2026-12-15');
});

test('load: v1 → v2 сохраняется, ключ v1 остаётся для отката', () => {
  const s = memStorage({ 'zerde-v1': JSON.stringify(V1) });
  const r = st.load(s, { rand: lcg(1) });
  assert.equal(r.from, 'v1');
  assert.ok(s.getItem('zerde-v1'), 'v1 не удалён');
  const again = st.load(s);
  assert.equal(again.from, 'v2'); assert.equal(st.xpTotal(again.S), 840); assert.equal(again.S.device, r.S.device);
});

test('load: пусто → новый; повреждённые данные сохраняются копией', () => {
  assert.equal(st.load(memStorage()).from, 'new');
  const s = memStorage({ 'zerde-v2': '{oops' });
  const r = st.load(s, { now: 5 });
  assert.equal(r.from, 'broken'); assert.equal(s.getItem('zerde-v2-broken-5'), '{oops');
});

test('normalize добавляет новые поля к старым сохранениям', () => {
  const S = st.normalize({ v: 2, device: 'dabc12345', prefs: { lang: 'en' }, xp: { dabc12345: 5 } });
  assert.equal(S.prefs.lang, 'en'); assert.equal(S.prefs.goal, 3); assert.deepEqual(S.prefs.remind, { days: [], time: '19:00' });
  assert.deepEqual(S.badges, {}); assert.equal(st.xpTotal(S), 5);
});

// Случайное состояние устройства для проверки свойств слияния
function randomState(rand, device, base = st.fresh(device)) {
  const S = JSON.parse(JSON.stringify(base)); S.device = device;
  const ids = ['digits', 'speed', 'seq', 'sw'], days = ['2026-12-20', '2026-12-21', '2026-12-22'];
  const n = () => Math.floor(rand() * 50);
  for (let i = 0; i < 6; i++) {
    const id = ids[n() % 4], d = days[n() % 3];
    st.ginc(S, 'xp', null, n()); st.ginc(S, 'days', d, n()); st.ginc(S, 'sess', d, 1); st.ginc(S, 'plays', id, 1);
    st.setLv(S, id, 1 + n() % 20, 1000 + n() * 10);
    if (!S.first[id]) S.first[id] = { v: 1 + n() % 5, at: 500 + n() };
    S.best[id] = Math.max(S.best[id] || 0, n() * 3); S.top[id] = Math.max(S.top[id] || 0, n() % 20);
    S.last[id] = { score: n(), acc: n(), lv: n() % 20, at: 2000 + n() * 7 };
    if (rand() < .3) S.puzzle[d] = 30 + n();
    if (rand() < .3) S.badges[['first', 'daily', 'week'][n() % 3]] = { at: 100 + n() };
  }
  if (rand() < .5) { S.prefs = { ...S.prefs, goal: [2, 3, 5][n() % 3], at: 10 + n() }; }
  S.trained = rand() < .5 ? days[n() % 3] : '';
  return S;
}
const canon = x => Array.isArray(x) ? '[' + x.map(canon).join() + ']' : x && typeof x === 'object' ? '{' + Object.keys(x).sort().map(k => JSON.stringify(k) + ':' + canon(x[k])).join() + '}' : JSON.stringify(x);
const data = S => { const c = st.publicCopy(S); delete c.device; return canon(c); };

test('merge коммутативно, ассоциативно и идемпотентно (200 случайных наборов)', () => {
  const rand = lcg(7);
  for (let k = 0; k < 200; k++) {
    const a = randomState(rand, 'daaaaaaaa'), b = randomState(rand, 'dbbbbbbbb'), c = randomState(rand, 'dcccccccc');
    assert.equal(data(st.merge(a, b)), data(st.merge(b, a)), 'коммутативность');
    assert.equal(data(st.merge(st.merge(a, b), c)), data(st.merge(a, st.merge(b, c))), 'ассоциативность');
    assert.equal(data(st.merge(a, a)), data(st.normalize(a)), 'идемпотентность');
    const m = st.merge(a, b);
    assert.equal(st.xpTotal(m), st.xpTotal(a) + st.xpTotal(b), 'XP двух устройств складывается');
    assert.equal(m.device, a.device, 'id устройства — локальный');
  }
});

test('merge не удваивает при повторной синхронизации и берёт свежий уровень', () => {
  const a = st.fresh('daaaaaaaa'); st.ginc(a, 'xp', null, 100); st.setLv(a, 'digits', 5, 100);
  const b = st.merge(st.fresh('dbbbbbbbb'), a); st.ginc(b, 'xp', null, 30); st.setLv(b, 'digits', 8, 200);
  const m1 = st.merge(a, b), m2 = st.merge(m1, b);
  assert.equal(st.xpTotal(m1), 130); assert.equal(st.xpTotal(m2), 130);
  assert.equal(st.lvOf(m2, 'digits'), 8);
});

test('publicCopy убирает токен, wipeAll удаляет только ключи приложения', () => {
  const S = st.fresh('dx'); S.account = { email: 'a@b.kz', token: 'tk_secret' };
  assert.ok(!JSON.stringify(st.publicCopy(S)).includes('tk_secret'));
  assert.ok(!st.exportJson(S).includes('tk_secret'));
  const s = memStorage({ 'zerde-v1': '1', 'zerde-v2': '2', 'zerde-events': '[]', other: 'keep' });
  st.wipeAll(s);
  assert.deepEqual([...s._map.keys()], ['other']);
});
