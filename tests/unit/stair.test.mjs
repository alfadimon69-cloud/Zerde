// Лестница сложности и очки — как в версии 2 (команда PL)
import test from 'node:test';
import assert from 'node:assert/strict';
import { lcg } from './helpers.mjs';
import { step, pointsFor, xpFor, pauseAfter, verdict } from '../../src/shell/stair.js';

// Эталон — дословная логика result() из версии 2
function legacy(r, ok, up, max) {
  if (ok) { r.st++; if (r.auto && r.st >= (up || 2)) { r.lv = Math.min(max, r.lv + 1); r.st = 0; } } else { r.st = 0; if (r.auto) r.lv = Math.max(1, r.lv - 1); }
  return r;
}

test('step совпадает с версией 2 на случайных последовательностях', () => {
  const rand = lcg(5);
  for (let k = 0; k < 300; k++) {
    const up = [undefined, 2, 3][k % 3], max = 20, auto = k % 4 !== 0;
    let a = { lv: 1 + (k % 20), st: 0, auto }, b = { lv: a.lv, streak: 0 };
    for (let i = 0; i < 40; i++) {
      const ok = rand() < 0.7;
      a = legacy(a, ok, up, max); b = step(b, ok, { up: up ?? 2, max, auto });
      assert.equal(b.lv, a.lv); assert.equal(b.streak, a.st);
    }
  }
});

test('очки, XP, пауза и заголовок как в версии 2', () => {
  assert.deepEqual([1, 4, 7, 20].map(pointsFor), [13, 20, 28, 60]);
  assert.equal(xpFor(0), 5); assert.equal(xpFor(155), 21);
  assert.equal(pauseAfter({}, { gap: 250 }, false), 250); assert.equal(pauseAfter({ show: 'x' }, {}, false), 1500);
  assert.equal(pauseAfter({ wait: 600 }, {}, true), 780); assert.equal(pauseAfter({}, {}, false), 700);
  assert.deepEqual([verdict(90, true), verdict(80, false), verdict(55, false), verdict(54, false)], ['best', 'great', 'good', 'grow']);
});
