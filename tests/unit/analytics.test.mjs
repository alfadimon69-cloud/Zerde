// События и воронки (команда AN)
import test from 'node:test';
import assert from 'node:assert/strict';
import { memStorage } from './helpers.mjs';
import { initAnalytics, track, readEvents, funnel, timeTo, addTransport, LIMIT } from '../../src/shell/analytics.js';

test('кольцевой буфер и очистка свойств от личных данных', () => {
  const s = memStorage(); initAnalytics({ storage: s, version: '0.3.0' });
  for (let i = 0; i < LIMIT + 20; i++) track('game_finish', { i });
  const ev = readEvents();
  assert.equal(ev.length, LIMIT); assert.equal(ev[0].p.i, 20);
  const e = track('x', { email: 'user@mail.kz', name: 'Иван Иванов', id: 'digits', n: 3, ok: true, bad: NaN, obj: { a: 1 } });
  assert.deepEqual(e.p, { id: 'digits', n: 3, ok: true });
  assert.equal(e.v, '0.3.0');
});

test('транспорт с ошибкой не ломает приложение', () => {
  initAnalytics({ storage: memStorage() });
  let got = 0; addTransport(() => { throw new Error('сеть'); }); addTransport(() => { got++; });
  track('a'); assert.equal(got, 1);
});

test('воронка и время до первой игры', () => {
  const ev = [
    { name: 'app_open', s: 'a', t: 0 }, { name: 'onb_done', s: 'a', t: 10 }, { name: 'game_start', s: 'a', t: 20 }, { name: 'game_finish', s: 'a', t: 90 },
    { name: 'app_open', s: 'b', t: 0 }, { name: 'game_start', s: 'b', t: 5 },
    { name: 'app_open', s: 'c', t: 0 }, { name: 'onb_done', s: 'c', t: 15 },
  ];
  assert.deepEqual(funnel(ev, ['app_open', 'onb_done', 'game_start', 'game_finish']).map(x => x.n), [3, 2, 1, 1]);
  assert.deepEqual(timeTo(ev, 'app_open', 'game_start').sort(), [20, 5].sort());
});
