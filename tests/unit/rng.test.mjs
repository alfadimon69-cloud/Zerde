import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { seeded, rnd, setRng, getRng, withRng, ri, pick, shuffle } from '../../src/shared/rng.js';

// Генератор mulberry32 должен совпадать с версией 2 бит в бит: от него зависят коды дуэлей и задача дня
test('seeded совпадает с генератором из версии 2', () => {
  const html = fs.readFileSync(new URL('../fixtures/legacy-v2.html', import.meta.url), 'utf8');
  const src = html.match(/const seeded=(s=>\(\)=>\{[^\n]*?\});/)[1];
  const legacy = eval(src);
  for (const seed of [1, 7, 20261222, 4821 * 7919 + 6, -5, 2 ** 31]) {
    const a = seeded(seed), b = legacy(seed);
    for (let i = 0; i < 50; i++) assert.equal(a(), b());
  }
});

test('withRng подменяет источник и возвращает прежний даже при ошибке', () => {
  const before = getRng();
  const v = withRng(seeded(5), () => [rnd(), rnd()]);
  assert.deepEqual(v, withRng(seeded(5), () => [rnd(), rnd()]));
  assert.equal(getRng(), before);
  assert.throws(() => withRng(seeded(1), () => { throw new Error('x'); }));
  assert.equal(getRng(), before);
});

test('ri, pick и shuffle используют текущий источник', () => {
  setRng(seeded(42));
  const a = [ri(1, 6), pick(['a', 'b', 'c']), shuffle([1, 2, 3, 4, 5]).join()];
  setRng(seeded(42));
  const b = [ri(1, 6), pick(['a', 'b', 'c']), shuffle([1, 2, 3, 4, 5]).join()];
  setRng(null);
  assert.deepEqual(a, b);
  for (let i = 0; i < 500; i++) { const x = ri(3, 7); assert.ok(x >= 3 && x <= 7 && Number.isInteger(x)); }
  const arr = [1, 2, 3]; shuffle(arr); assert.deepEqual(arr, [1, 2, 3], 'shuffle не меняет исходный массив');
});
