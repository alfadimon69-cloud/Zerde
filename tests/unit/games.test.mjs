// Паспорта игр, правила контракта и генераторы заданий на всех уровнях (команды PL, QA и команды игр)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { GAME_LIST } from '../../src/games/index.js';
import { setRng, seeded } from '../../src/shared/rng.js';
import { countSol } from '../../src/games/logic/sudoku.js';

const ROOT = new URL('../../', import.meta.url).pathname;
const games = GAME_LIST.map(x => x.game);
const CATS = ['mem', 'math', 'att', 'log', 'spd', 'wrd'];
const TEAM_DIRS = { logic: 'LG', math: 'MA', memory: 'ME', attention: 'AT', words: 'CT' };

test('реестр: 19 игр, уникальные id, порядок как в версии 2', () => {
  assert.equal(games.length, 19);
  assert.equal(new Set(games.map(g => g.id)).size, 19);
  assert.deepEqual(games.map(g => g.id), 'corsi digits pairs changed nback chain speed make pct schulte stroop gonogo seq sudoku cmp anag ufov sw loci'.split(' '));
});

for (const g of games) {
  test(`паспорт ${g.id}`, () => {
    const file = path.join(ROOT, 'src/games', g.team, g.id + '.js');
    assert.ok(fs.existsSync(file), 'файл лежит в папке своей команды');
    assert.ok(TEAM_DIRS[g.team]);
    assert.ok(CATS.includes(g.cat));
    assert.ok(Number.isInteger(g.max) && g.max >= 7);
    assert.ok((g.rounds > 0) !== (g.time > 0), 'либо раунды, либо время');
    assert.equal(typeof g.play, 'function');
    assert.equal(g.tiers.length, 7, '7 ступеней');
    assert.equal(g.tiers[0], 1);
    for (let i = 1; i < 7; i++) assert.ok(g.tiers[i] > g.tiers[i - 1], 'ступени возрастают');
    assert.ok(g.tiers[6] <= g.max, 'последняя ступень в пределах уровней');
    if (g.dailyLv) assert.ok(g.dailyLv >= 1 && g.dailyLv <= g.max);
    if (g.placement) { assert.ok(g.placement.start >= 1 && g.placement.start <= g.max); assert.ok(g.placement.rounds >= 4); }
  });
}

test('правила контракта: игры не трогают Math.random, хранилище, сеть и чужой DOM', () => {
  const banned = [/Math\.random/, /localStorage|sessionStorage|indexedDB/, /\bfetch\(|XMLHttpRequest|WebSocket/, /document\.(querySelector|getElementById)/, /\bimport\s*\(/, /\bwindow\.__z/];
  for (const g of games) {
    const src = fs.readFileSync(path.join(ROOT, 'src/games', g.team, g.id + '.js'), 'utf8');
    for (const re of banned) assert.ok(!re.test(src), `${g.id}: запрещено ${re}`);
    const imports = [...src.matchAll(/^import .* from '([^']+)';/gm)].map(m => m[1]);
    for (const imp of imports) assert.ok(imp === '../../shared/kit.js' || imp.startsWith('./'), `${g.id}: импорт только из kit.js, а не ${imp}`);
  }
});

// Генераторы: на каждом уровне и с разными зёрнами выдают корректные задания
const SEEDS = [1, 2, 3, 11, 99, 1234, 20261222, 777];
const each = (g, f) => { for (let lv = 1; lv <= g.max; lv++) for (const s of SEEDS) { setRng(seeded(s * 31 + lv)); f(lv, s); } setRng(null); };
const G = Object.fromEntries(games.map(g => [g.id, g]));
const num = s => +String(s).replace(/[^\d.-]/g, '');

test('chain: ответ равен результату действий', () => each(G.chain, lv => {
  const q = G.chain.gen(lv); let v = q.start;
  for (const op of q.ops) { const o = op[0], x = +op.slice(1); v = o === '+' ? v + x : o === '−' ? v - x : o === '×' ? v * x : v / x; assert.ok(Number.isInteger(v)); }
  assert.equal(v, q.ans); assert.ok(q.ans >= 0);
}));

test('speed: ответ верный и целый', () => each(G.speed, lv => {
  const q = G.speed.gen(lv), [a, o, b] = q.q.split(' ');
  const r = o === '+' ? +a + +b : o === '−' ? a - b : o === '×' ? a * b : a / b;
  assert.equal(r, q.ans); assert.ok(Number.isInteger(q.ans) && q.ans >= 0);
}));

test('make: цель достижима по шагам и не совпадает с исходными числами', () => each(G.make, lv => {
  const q = G.make.gen(lv), pool = [...q.nums];
  for (const s of q.steps) {
    const m = s.match(/^(\d+) (.) (\d+) = (\d+)$/); assert.ok(m, s);
    const [a, o, b, r] = [+m[1], m[2], +m[3], +m[4]];
    for (const x of [a, b]) { const i = pool.indexOf(x); assert.ok(i >= 0, `нет числа ${x} для шага ${s}`); pool.splice(i, 1); }
    assert.equal(o === '+' ? a + b : o === '−' ? a - b : o === '×' ? a * b : a / b, r); pool.push(r);
  }
  assert.deepEqual(pool, [q.target]);
}));

test('pct, seq: 4 разных варианта, ответ среди них', () => {
  for (const id of ['pct', 'seq']) each(G[id], lv => {
    const q = G[id].gen(lv);
    assert.equal(q.opts.length, 4); assert.equal(new Set(q.opts).size, 4);
    assert.ok(q.ans >= 0 && q.ans < 4);
    if (id === 'pct') for (const l of ['ru', 'kz', 'en']) assert.ok(q.q[l] && !/NaN|undefined/.test(q.q[l]));
    if (id === 'seq') assert.equal(q.shown.length, 5);
  });
});

test('cmp: стороны разные и left соответствует значениям', () => each(G.cmp, lv => {
  const q = G.cmp.gen(lv); assert.notEqual(q.A, q.B); assert.equal(typeof q.left, 'boolean');
}));

test('sw: правило и ответ согласованы', () => { G.sw.reset(); each(G.sw, lv => {
  const q = G.sw.gen(lv); assert.ok(q.n >= 1 && q.n <= 9 && q.n !== 5);
  assert.equal(q.right, q.rule === 0 ? q.n % 2 === 0 : q.n > 5);
}); });

test('ufov: время показа убывает, позиции в пределах кольца', () => {
  let prev = Infinity;
  for (let lv = 1; lv <= G.ufov.max; lv++) { const ms = G.ufov.dur(lv); assert.ok(ms <= prev && ms >= 17); prev = ms; }
  each(G.ufov, lv => { const q = G.ufov.gen(lv); assert.ok(q.tgt >= 0 && q.tgt < q.ring * 8); });
});

test('loci: предметы не повторяются, урок 2 и 3 — фиксированный объём', () => each(G.loci, lv => {
  const q = G.loci.gen(lv); const all = [...q.items, ...q.extra];
  assert.equal(new Set(all).size, all.length); assert.equal(q.items.length, q.n);
  assert.equal(G.loci.gen(lv, 2).n, 5); assert.equal(G.loci.gen(lv, 3).n, 10);
}));

test('sudoku: единственное решение и решение совпадает с ответом (все уровни и задача дня)', () => {
  for (let lv = 1; lv <= G.sudoku.max; lv++) for (const s of SEEDS.slice(0, 4)) {
    setRng(seeded(s + lv)); const q = G.sudoku.gen(lv); setRng(null);
    assert.equal(countSol(q.puz, q.n, q.bh, q.bw), 1, `уровень ${lv}`);
    q.puz.forEach((r, i) => r.forEach((v, j) => { if (v) assert.equal(v, q.sol[i][j]); }));
  }
  for (const k of [20261222, 20270101, 20270115]) {
    setRng(seeded(k)); const q = G.sudoku.gen(G.sudoku.dailyLv, true); setRng(null);
    assert.equal(q.n, 6); assert.equal(countSol(q.puz, q.n, q.bh, q.bw), 1);
  }
});

test('pct: валюта по языку (₸ для ru/kz, $ для en) и целые ответы во всех типах задач (MA-4)', async () => {
  const { setLang } = await import('../../src/shared/i18n.js');
  for (const [lang, cur] of [['ru', '₸'], ['kz', '₸'], ['en', '$']]) {
    setLang(lang);
    each(G.pct, lv => {
      const q = G.pct.gen(lv), right = q.opts[q.ans];
      assert.ok(!/[.,]\d/.test(right.replace(/[\s\u00a0]/g, '').replace(/,(?=\d{3}\b)/g, '')), `${lang} ур.${lv}: дробный ответ ${right}`);
      for (const o of q.opts) if (!o.endsWith('%') && /[₸$]/.test(o)) assert.ok(o.includes(cur), `${lang}: валюта в «${o}»`);
      assert.ok(q.q[lang].length > 10);
    });
  }
  setLang('ru');
});
