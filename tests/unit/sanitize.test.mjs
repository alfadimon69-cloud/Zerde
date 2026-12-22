// Защита данных: любой мусор, подделка или атака в сохранении не ломает приложение (команды PL, ID, QA)
import test from 'node:test';
import assert from 'node:assert/strict';
import { lcg, memStorage } from './helpers.mjs';
import { sanitize, setLimits } from '../../src/shell/sanitize.js';
import * as st from '../../src/shell/state.js';
import { GAME_LIST } from '../../src/games/index.js';

setLimits({ games: Object.fromEntries(GAME_LIST.map(x => [x.game.id, x.game.max])) });
const dev = () => 'dfuzz0000';

// Проверка результата: только ожидаемые типы, числа конечны, нигде нет разметки
function assertClean(S, where = '') {
  const walk = (x, path) => {
    if (x === null) return;
    if (typeof x === 'number') { assert.ok(Number.isFinite(x), `${where}${path}: не число`); return; }
    if (typeof x === 'string') { assert.ok(!/[<>"`]/.test(x) || path.endsWith('.email'), `${where}${path}: опасная строка ${x}`); assert.ok(x.length <= 200, `${where}${path}: длинная строка`); return; }
    if (typeof x === 'boolean') return;
    assert.equal(typeof x, 'object', `${where}${path}: тип ${typeof x}`);
    assert.ok(Object.getPrototypeOf(x) === Object.prototype || Array.isArray(x), `${where}${path}: подменён прототип`);
    for (const k of Object.keys(x)) { assert.ok(k !== '__proto__' && k !== 'constructor', `${where}${path}.${k}`); walk(x[k], `${path}.${k}`); }
  };
  walk(S, 'S');
}

const NASTY = [
  null, undefined, 0, -1, 1e308, -1e308, NaN, Infinity, '', '0', '1e9', 'NaN', true, false, [], [1, 2], {}, { v: 9 },
  '<img src=x onerror=alert(1)>', 'javascript:alert(1)', '"><script>alert(1)</script>', 'x'.repeat(10000),
  { __proto__: { polluted: 1 } }, JSON.parse('{"__proto__":{"polluted":1}}'), { constructor: { prototype: { polluted: 1 } } },
];

test('сохранение из случайного мусора: не падает, результат чистый и повторно не меняется (5000 наборов)', () => {
  const rand = lcg(42), pick = a => a[Math.floor(rand() * a.length)];
  const keys = ['v', 'device', 'prefs', 'lang', 'goal', 'xp', 'days', 'sess', 'plays', 'lv', 'first', 'last', 'top', 'best', 'puzzle', 'course', 'duel', 'badges', 'place', 'dirs', 'trained', 'account', 'remind', 'auto', 'digits', 'sw', '2026-12-22', 'dabcdefgh', 'QS6-4821', 'loci.1', 'log', 'email', 'token', '__proto__', 'constructor', 'prototype', 'at', 'tier', 'score', 'acc', 'spa'];
  const gen = depth => {
    if (depth > 4 || rand() < 0.35) return pick(NASTY);
    if (rand() < 0.15) return Array.from({ length: Math.floor(rand() * 4) }, () => gen(depth + 1));
    const o = {};
    for (let i = 0, n = Math.floor(rand() * 6); i < n; i++) o[pick(keys)] = gen(depth + 1);
    return o;
  };
  for (let i = 0; i < 5000; i++) {
    const raw = gen(0);
    const a = sanitize(raw, dev);
    assertClean(a, `#${i} `);
    assert.deepEqual(sanitize(a, dev), a, `#${i}: повторная проверка меняет данные`);
  }
  assert.equal(({}).polluted, undefined, 'Object.prototype не загрязнён');
});

test('подделанные значения обрезаются до допустимых', () => {
  const S = sanitize({
    device: '<b>x</b>', prefs: { lang: 'kz', goal: 7, calm: 'yes', remind: { days: [0, 0, 9, -1, '3', 'x'], time: '25:99' }, auto: { digits: 'no', evil: true } },
    xp: { dabcdefgh: 1e20, 'dabcdefg<': 5 }, lv: { digits: { v: 999, at: -5 }, hacked: { v: 1 }, sw: 'x' },
    last: { pct: { score: '12<script>', acc: 400, lv: 0, spa: Infinity, at: 'now' } }, duel: { 'qs6-4821': 10, 'QS6-4821': 1e12 },
    trained: '2026-13-45', account: { email: 'a@b.kz', token: '<script>' }, course: { 'loci.1': true, 'x.y': 1 }, extra: 'дроп',
  }, dev);
  assert.equal(S.device, 'dfuzz0000');
  assert.deepEqual(S.prefs.remind, { days: [0, 3], time: '19:00' });
  assert.equal(S.prefs.lang, 'ru'); assert.equal(S.prefs.goal, 3); assert.equal(S.prefs.calm, false);
  assert.deepEqual(S.prefs.auto, {});
  assert.deepEqual(S.xp, { dabcdefgh: 1e9 });
  assert.deepEqual(S.lv, { digits: { v: 24, at: 0 } }, 'уровень не выше максимума игры, неизвестные игры отброшены');
  assert.deepEqual(S.last.pct, { score: 0, acc: 100, lv: 1, spa: null, at: 0 });
  assert.deepEqual(S.duel, { 'QS6-4821': 1e7 });
  assert.equal(S.trained, ''); assert.equal(S.account, null); assert.deepEqual(S.course, { 'loci.1': 1 });
  assert.equal(S.extra, undefined);
});

test('загрузка подделанного сохранения и слияние с вредным «сервером» безопасны', () => {
  const s = memStorage({ 'zerde-v2': JSON.stringify({ v: 2, device: 'dabcdefgh', xp: { dabcdefgh: 50 }, lv: { digits: { v: '<img>', at: 1 } }, __proto__: { x: 1 } }) });
  const { S } = st.load(s);
  assert.equal(st.xpTotal(S), 50); assert.equal(st.lvOf(S, 'digits'), 1);
  const evil = JSON.parse('{"v":2,"device":"dzzzzzzzz","xp":{"dzzzzzzzz":"1e99","__proto__":{"a":1}},"best":{"digits":"<svg onload=alert(1)>"},"plays":{"constructor":{"dzzzzzzzz":5}}}');
  const m = st.merge(S, evil);
  assertClean(m);
  assert.equal(st.xpTotal(m), 50 + 1e9); assert.equal(m.best.digits, undefined); assert.equal(m.device, 'dabcdefgh');
  assert.equal(({}).a, undefined);
});

test('id устройства — криптографически случайный и правильного вида', () => {
  const ids = new Set(Array.from({ length: 2000 }, () => st.newDeviceId()));
  assert.equal(ids.size, 2000);
  for (const id of ids) assert.match(id, /^d[a-z0-9]{8}$/);
});
