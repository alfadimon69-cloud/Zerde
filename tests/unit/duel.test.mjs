// Коды дуэлей и проверка результатов на «сервере» (команда SO)
import test from 'node:test';
import assert from 'node:assert/strict';
import { lcg } from './helpers.mjs';
import { parseCode, makeDuel, validateDuelResult, maxScore } from '../../src/shell/duel.js';
import { pointsFor } from '../../src/shell/stair.js';

test('parseCode: формат версии 2', () => {
  assert.deepEqual(parseCode('QS6-4821'), { id: 'speed', lv: 6, seed: 4821, code: 'QS6-4821' });
  assert.deepEqual(parseCode(' qs 6 4821 '), { id: 'speed', lv: 6, seed: 4821, code: 'QS6-4821' });
  assert.equal(parseCode('QS64821').code, 'QS6-4821');
  assert.equal(parseCode('DS24-1000').lv, 24);
  for (const bad of ['', 'XX6-4821', 'QS0-4821', 'QS25-4821', 'QS6-482', 'QS6-48210', 'Q6-4821', 'QS-4821', null]) assert.equal(parseCode(bad), null, String(bad));
});

test('makeDuel: уровень в пределах игры, зерно из 4 цифр', () => {
  const r = lcg(3);
  for (let i = 0; i < 100; i++) {
    const d = makeDuel('cmp', 99, r);
    assert.equal(d.lv, 20); assert.ok(d.seed >= 1000 && d.seed <= 9999); assert.deepEqual(parseCode(d.code), d);
  }
});

test('validateDuelResult принимает честные и отклоняет невозможные результаты', () => {
  const code = 'DS7-1234', p = pointsFor(7);
  assert.ok(validateDuelResult({ code, score: 8 * p, acc: 100, n: 8, ms: 90000 }).ok);
  assert.ok(validateDuelResult({ code, score: 0, acc: 0, n: 8 }).ok);
  const bad = [
    [{ code: 'ZZ1-1111', score: 0, acc: 0, n: 1 }, 'code'],
    [{ code, score: 9 * p, acc: 100, n: 9 }, 'score'],
    [{ code, score: p + 1, acc: 50, n: 4 }, 'score'],
    [{ code, score: 3 * p, acc: 101, n: 4 }, 'acc'],
    [{ code, score: 5 * p, acc: 100, n: 3 }, 'score'],
    [{ code, score: 2 * p, acc: 100, n: 2, ms: 100 }, 'speed'],
    [{ code, score: -1, acc: 0, n: 1 }, 'format'],
    [{ code, score: '10', acc: 0, n: 1 }, 'format'],
    [null, 'format'],
  ];
  for (const [r, reason] of bad) assert.equal(validateDuelResult(r).reason, reason, JSON.stringify(r));
  assert.ok(maxScore(parseCode('QS6-4821')) > 0);
});
