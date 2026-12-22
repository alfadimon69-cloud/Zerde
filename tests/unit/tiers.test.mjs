// Ступени: формулы паспорта совпадают с кодом игр, тексты есть на 3 языках (команды PL, CT)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { GAME_LIST } from '../../src/games/index.js';
import { PARAMS, makeTexts, tierRanges } from '../../tools/tier-texts.mjs';
import { setRng, seeded } from '../../src/shared/rng.js';
import { tierOf, tierRange, tierStart } from '../../src/shell/registry.js';

const G = Object.fromEntries(GAME_LIST.map(x => [x.game.id, x.game]));
const content = Object.fromEntries(['ru', 'kz', 'en'].map(l => [l, JSON.parse(fs.readFileSync(new URL(`../../content/${l}.json`, import.meta.url)))]));
const at = (lv, f) => { setRng(seeded(lv * 13 + 5)); try { return f(); } finally { setRng(null); } };

test('PARAMS сверены с генераторами игр', () => {
  for (let lv = 1; lv <= 24; lv++) {
    if (lv <= G.chain.max) assert.equal(at(lv, () => G.chain.gen(lv)).ops.length, PARAMS.chain(lv).steps, `chain ${lv}`);
    if (lv <= G.make.max) { assert.equal(at(lv, () => G.make.gen(lv)).nums.length, PARAMS.make(lv).cnt); assert.equal(G.make.opsFor(lv).length, PARAMS.make(lv).ops); }
    if (lv <= G.sudoku.max) { const q = at(lv, () => G.sudoku.gen(lv)); assert.equal(q.n, PARAMS.sudoku(lv).n); assert.equal(q.puz.flat().filter(v => !v).length, PARAMS.sudoku(lv).holes, `sudoku ${lv}`); }
    if (lv <= G.ufov.max) { assert.equal(G.ufov.dur(lv), PARAMS.ufov(lv).ms); assert.equal(at(lv, () => G.ufov.gen(lv)).ring, PARAMS.ufov(lv).ring); }
    if (lv <= G.loci.max) { const q = at(lv, () => G.loci.gen(lv)); assert.equal(q.n, PARAMS.loci(lv).n); assert.equal(q.extra.length, PARAMS.loci(lv).extra); }
  }
});

test('у каждой игры есть параметры и тексты всех 7 ступеней на 3 языках', () => {
  for (const id in G) {
    assert.ok(PARAMS[id], id);
    const gen = makeTexts(G[id]);
    for (const l of ['ru', 'kz', 'en']) {
      const tiers = content[l].games[id].tiers;
      assert.equal(tiers.length, 7, `${id} ${l}`);
      tiers.forEach((s, i) => { assert.ok(s && s.length > 3, `${id} ${l} ступень ${i + 1} пустая`); assert.ok(!/undefined|NaN|\{/.test(s), `${id} ${l}: ${s}`); });
      assert.equal(gen[l].length, 7);
    }
  }
});

test('соседние ступени различаются (или честно помечены как закрепление)', () => {
  for (const id in G) for (const l of ['ru', 'kz', 'en']) {
    const tiers = content[l].games[id].tiers;
    for (let i = 1; i < 7; i++) assert.notEqual(tiers[i], tiers[i - 1], `${id} ${l} ${i}`);
  }
});

test('tierOf / tierRange / tierStart покрывают все уровни без дыр', () => {
  for (const id in G) {
    const g = G[id]; let covered = 0;
    for (let i = 0; i < 7; i++) {
      const [a, b] = tierRange(id, i); assert.ok(a <= b); covered += b - a + 1;
      assert.equal(tierStart(id, i), a);
      for (let lv = a; lv <= b; lv++) assert.equal(tierOf(id, lv), i);
    }
    assert.equal(covered, g.max, id);
    assert.deepEqual(tierRanges(g), [...Array(7)].map((_, i) => tierRange(id, i)));
  }
});
