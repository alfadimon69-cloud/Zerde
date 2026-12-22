// Учёт результата игры: правила версии 2 + новые поля (команды PL, AC, RT)
import test from 'node:test';
import assert from 'node:assert/strict';
import { day } from './helpers.mjs';
import { fresh, xpTotal, dayXp, sessN, playsN, lvOf, firstOf } from '../../src/shell/state.js';
import { applyFinish, deltas } from '../../src/shell/progress.js';
import { BADGES } from '../../src/shell/badges.js';

const base = (o = {}) => ({ id: 'digits', lv0: 3, lv: 5, score: 150, ok: 6, n: 8, acc: 75, ms: 60000, daily: false, duel: null, lesson: 0, placement: null, queue: null, auto: true, fixed: false, ...o });
const NOW = day(2026, 12, 22);

test('обычная игра: XP, занятие, уровень, рекорд, первый уровень, прошлый результат', () => {
  const S = fresh('dt');
  const o1 = applyFinish(S, base(), NOW);
  assert.equal(o1.xp, 20); assert.equal(xpTotal(S), 20); assert.equal(dayXp(S, '2026-12-22'), 20); assert.equal(sessN(S, '2026-12-22'), 1);
  assert.equal(lvOf(S, 'digits'), 5); assert.equal(S.top.digits, 5); assert.equal(playsN(S, 'digits'), 1); assert.equal(firstOf(S, 'digits'), 5);
  assert.equal(o1.record, false, 'первая игра — не рекорд'); assert.equal(S.best.digits, 150);
  assert.equal(o1.prev, null); assert.equal(o1.tierFrom, 0); assert.equal(o1.tierTo, 1);
  assert.ok(o1.badges.includes('first'));
  const o2 = applyFinish(S, base({ lv0: 5, lv: 6, score: 200, acc: 90 }), NOW);
  assert.equal(o2.record, true); assert.equal(o2.head, 'best'); assert.deepEqual(o2.prev, { score: 150, acc: 75, lv: 5, spa: 7.5, at: NOW.getTime() });
  assert.equal(firstOf(S, 'digits'), 5, 'первый уровень не меняется');
  const ds = deltas(o2.prev, base({ score: 200, acc: 90, lv: 6, ms: 48000, n: 8 }));
  assert.deepEqual(ds.map(x => x.key), ['dAcc', 'dLevel', 'dScore', 'dSpeed']);
  assert.deepEqual(ds.map(x => x.d), [15, 1, 50, 1.5], 'скорость: 7,5 → 6 с на ответ — лучше на 1,5');
  assert.equal(deltas(null, base()), null);
});

test('игра без ответов не засчитывает занятие (как в версии 2)', () => {
  const S = fresh('dt'); applyFinish(S, base({ n: 0, ok: 0, score: 0, acc: 0 }), NOW);
  assert.equal(sessN(S, '2026-12-22'), 0); assert.equal(xpTotal(S), 5);
});

test('задача дня: первое решение фиксирует время', () => {
  const S = fresh('dt');
  const a = applyFinish(S, base({ id: 'sudoku', daily: true, ok: 1, n: 1, ms: 95400 }), NOW);
  assert.equal(a.kind, 'daily'); assert.equal(S.puzzle['2026-12-22'], 95);
  applyFinish(S, base({ id: 'sudoku', daily: true, ok: 1, n: 1, ms: 30000 }), NOW);
  assert.equal(S.puzzle['2026-12-22'], 95, 'повторное решение не перезаписывает');
  assert.equal(lvOf(S, 'sudoku'), 0, 'задача дня не меняет уровень игры');
  assert.ok(S.badges.puzzle);
});

test('дуэль: лучший результат по коду', () => {
  const S = fresh('dt'), duel = { id: 'speed', lv: 6, seed: 4821, code: 'QS6-4821' };
  const a = applyFinish(S, base({ id: 'speed', duel, score: 100 }), NOW);
  assert.equal(a.duelPrev, null); assert.equal(S.duel['QS6-4821'], 100);
  const b = applyFinish(S, base({ id: 'speed', duel, score: 80 }), NOW);
  assert.equal(b.duelPrev, 100); assert.equal(S.duel['QS6-4821'], 100); assert.equal(lvOf(S, 'speed'), 0);
});

test('урок: зачёт от 60%', () => {
  const S = fresh('dt');
  assert.equal(applyFinish(S, base({ id: 'loci', course: 'loci', lesson: 2, acc: 59 }), NOW).pass, false);
  assert.equal(applyFinish(S, base({ id: 'loci', course: 'loci', lesson: 2, acc: 60 }), NOW).pass, true);
  assert.deepEqual(S.course, { 'loci.2': 1 });
});

test('тренировка дня засчитывается после третьей игры', () => {
  const S = fresh('dt'), ids = ['pairs', 'pct', 'cmp'];
  for (let i = 0; i < 3; i++) { const o = applyFinish(S, base({ id: ids[i], queue: { ids, i } }), NOW); assert.equal(!!o.trainedNow, i === 2); }
  assert.equal(S.trained, '2026-12-22'); assert.ok(S.badges.daily);
});

test('курс как данные: зачёт по порогу курса, значок за весь курс', () => {
  const S = fresh('dt');
  for (const n of [1, 2, 3]) applyFinish(S, base({ id: 'loci', course: 'loci', lesson: n, acc: 80 }), NOW);
  assert.ok(!S.badges.course);
  const o = applyFinish(S, base({ id: 'digits', course: 'loci', lesson: 4, acc: 100 }), NOW);
  assert.ok(o.badges.includes('course'));
  assert.deepEqual(Object.keys(S.course).sort(), ['loci.1', 'loci.2', 'loci.3', 'loci.4']);
});

test('стартовый тест ставит ступени направлению', () => {
  const S = fresh('dt');
  const o = applyFinish(S, base({ id: 'seq', lv0: 5, lv: 9, placement: { i: 0, n: 4 } }), NOW);
  assert.equal(o.kind, 'placement'); assert.equal(o.place.tier, 3, 'тест даёт ступени 1–4: ур. 9 (ступень 5) → ступень 4');
  assert.equal(lvOf(S, 'sudoku'), 7, 'судоку получает начало ступени 4');
  const o2 = applyFinish(S, base({ id: 'digits', lv0: 4, lv: 5, placement: { i: 2, n: 4 } }), NOW);
  assert.equal(o2.place.tier, 1); assert.equal(lvOf(S, 'corsi'), 4); assert.equal(lvOf(S, 'digits'), 5);
});

test('значки: разносторонний за неделю и ступень 4', () => {
  const S = fresh('dt');
  for (const id of ['seq', 'speed', 'digits']) applyFinish(S, base({ id, lv0: 1, lv: 2 }), NOW);
  assert.ok(!S.badges.allDirs);
  const o = applyFinish(S, base({ id: 'ufov', lv0: 8, lv: 9 }), NOW);
  assert.ok(o.badges.includes('allDirs')); assert.ok(o.badges.includes('tier4'));
  assert.equal(applyFinish(S, base({ id: 'ufov' }), NOW).badges.length, 0, 'значок выдаётся один раз');
  assert.equal(BADGES.length, 10);
});
