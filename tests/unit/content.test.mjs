// Тексты: одинаковые ключи и подстановки на ru/kz/en, все ключи из кода существуют (команды CT, LG, QA)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = new URL('../../', import.meta.url).pathname;
const L = ['ru', 'kz', 'en'];
const C = Object.fromEntries(L.map(l => [l, JSON.parse(fs.readFileSync(path.join(ROOT, 'content', l + '.json'), 'utf8'))]));

const shape = (o, p = '') => {
  if (Array.isArray(o)) return o.flatMap((x, i) => shape(x, `${p}[${i}]`));
  if (o && typeof o === 'object') return Object.keys(o).sort().flatMap(k => shape(o[k], p ? `${p}.${k}` : k));
  return [p];
};
const get = (o, p) => p.split(/\.|\[(\d+)\]/).filter(Boolean).reduce((x, k) => x?.[k], o);
const vars = s => [...String(s).matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort().join();

test('одинаковая структура текстов на трёх языках', () => {
  const ru = shape(C.ru);
  for (const l of ['kz', 'en']) assert.deepEqual(shape(C[l]), ru, `структура ${l} отличается от ru`);
});

test('нет пустых строк и подстановки совпадают', () => {
  for (const p of shape(C.ru)) {
    const r = get(C.ru, p);
    if (typeof r !== 'string') continue;
    for (const l of L) {
      const s = get(C[l], p);
      assert.ok(typeof s === 'string' && s.trim().length > 0, `${l}: пусто ${p}`);
      assert.equal(vars(s), vars(r), `${l}: подстановки в ${p}`);
    }
  }
});

test('словари фиксированного размера', () => {
  for (const l of L) {
    assert.equal(C[l].tierNames.length, 7); assert.equal(C[l].weekdays.length, 7); assert.equal(C[l].ranks.length, 6);
    assert.deepEqual(Object.keys(C[l].dirs).sort(), ['att', 'log', 'math', 'mem']);
    assert.equal(Object.keys(C[l].badges).length, 10);
    assert.equal(C[l].courses.loci.lessons.length, 4);
  }
});

test('все ключи t(...) из кода есть в текстах', () => {
  const files = [];
  const walk = d => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (p.endsWith('.js') && !p.includes('/content/')) files.push(p); } };
  walk(path.join(ROOT, 'src'));
  const missing = [];
  for (const f of files) {
    const src = fs.readFileSync(f, 'utf8');
    for (const m of src.matchAll(/\bt\('([A-Za-z0-9_]+)'/g)) if (!(m[1] in C.ru.ui)) missing.push(`${path.relative(ROOT, f)}: ${m[1]}`);
    for (const m of src.matchAll(/\bt\(x\.key\)|t\(out\.head\)/g)) void m;
  }
  assert.deepEqual(missing, []);
  for (const k of ['dScore', 'dAcc', 'dLevel', 'best', 'great', 'good', 'grow']) assert.ok(k in C.ru.ui, k); // ключи, которые код строит динамически
});

test('кириллица казахского: нет латинских двойников в казахских текстах интерфейса', () => {
  // типичная ошибка машинного перевода — латинская «a/o/e/c/p/x» внутри казахского слова
  const bad = [];
  for (const p of shape(C.kz)) {
    const s = get(C.kz, p); if (typeof s !== 'string') continue;
    for (const w of s.split(/[^\p{L}]+/u)) if (/[а-яәіңғүұқөһ]/i.test(w) && /[a-z]/i.test(w)) bad.push(`${p}: ${w}`);
  }
  assert.deepEqual(bad, []);
});

test('лимиты длины CT-3 и CT-4', () => {
  for (const l of L) {
    const ui = C[l].ui;
    for (const k of ['onb1Title', 'onb2Title', 'onb3Title']) assert.ok(ui[k].length <= 40, `${l}.${k}: ${ui[k].length} > 40`);
    for (const k of ['onb1Text', 'onb2Text', 'onbPlaceSub']) assert.ok(ui[k].length <= 140, `${l}.${k}: ${ui[k].length} > 140`);
    for (const k of ['onbStart', 'onbPlace', 'next', 'placeGo', 'placeSkip', 'later', 'start']) assert.ok(ui[k].length <= 20, `${l}.${k}: ${ui[k].length} > 20`);
    for (const id in C[l].games) C[l].games[id].tiers.forEach((s, i) => assert.ok(s.length <= 80, `${l} ${id} ступень ${i + 1}: ${s.length} > 80`));
  }
});
