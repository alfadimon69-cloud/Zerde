// Неделя, цель, серия с выходной неделей (команды RT, QA)
import test from 'node:test';
import assert from 'node:assert/strict';
import { day } from './helpers.mjs';
import { fresh, ginc } from '../../src/shell/state.js';
import { monday, weekCount, weekNow, weeksRow, streak, weeksMet, sessionDays } from '../../src/shell/week.js';
import { dayKey } from '../../src/shared/util.js';

const withSessions = keys => { const S = fresh('dtest0001'); for (const k of keys) ginc(S, 'sess', k, 3); return S; };
// дни недели, начинающейся с понедельника m (Date), по смещениям
const wk = (m, ...offs) => offs.map(o => { const d = new Date(m); d.setDate(d.getDate() + o); return dayKey(d); });

test('monday: неделя с понедельника', () => {
  assert.equal(dayKey(monday(day(2026, 12, 22))), '2026-12-21'); // вторник
  assert.equal(dayKey(monday(day(2026, 12, 27))), '2026-12-21'); // воскресенье
  assert.equal(dayKey(monday(day(2026, 12, 21))), '2026-12-21');
  assert.equal(dayKey(monday(day(2027, 1, 1))), '2026-12-28');
});

test('занятие — 3 игры за день', () => {
  const S = fresh('dt'); ginc(S, 'sess', '2026-12-21', 2); ginc(S, 'sess', '2026-12-22', 3);
  assert.equal(weekCount(S, monday(day(2026, 12, 22))), 1);
  assert.equal(weekNow(S, day(2026, 12, 23)), 1);
  assert.equal(sessionDays(S), 1);
});

test('weeksRow как в версии 2', () => {
  const m = monday(day(2026, 12, 21));
  const prev = d => { const x = new Date(d); x.setDate(x.getDate() - 7); return x; };
  const S = withSessions([...wk(prev(prev(m)), 0, 2), ...wk(prev(m), 1, 3), ...wk(m, 0)]);
  assert.equal(weeksRow(S, 2, day(2026, 12, 22)), 2); // текущая не выполнена — считаем с прошлой
  ginc(S, 'sess', '2026-12-23', 3);
  assert.equal(weeksRow(S, 2, day(2026, 12, 24)), 3);
});

test('серия: одна выходная неделя в месяц не обрывает серию', () => {
  // недели с понедельниками 23.11, 30.11, 7.12, 14.12 (пропуск), 21.12 — цель 1
  const S = withSessions(['2026-11-23', '2026-12-01', '2026-12-08', '2026-12-22']);
  const r = streak(S, 1, day(2026, 12, 23));
  assert.equal(r.n, 4); assert.deepEqual(r.rest, ['2026-12-14']); assert.equal(r.restThisMonth, true);
});

test('серия: два пропуска в одном месяце обрывают серию', () => {
  const S = withSessions(['2026-11-30', '2026-12-22']); // пропущены недели 7.12 и 14.12
  assert.equal(streak(S, 1, day(2026, 12, 23)).n, 1);
});

test('серия: текущая неделя в процессе не обрывает; выходная в начале истории не считается', () => {
  const S = withSessions(['2026-12-15']);
  const r = streak(S, 1, day(2026, 12, 22)); // эта неделя ещё не выполнена
  assert.equal(r.n, 1); assert.deepEqual(r.rest, []);
  const empty = streak(fresh('dz'), 3, day(2026, 12, 22));
  assert.equal(empty.n, 0); assert.equal(empty.restThisMonth, false);
});

test('серия: выходные недели в разных месяцах', () => {
  // выполнены недели 26.10, 9.11, 23.11; сейчас неделя 30.11 (идёт). 16.11 — выходная ноября, 2.11 — второй пропуск в ноябре → обрыв
  const S = withSessions(['2026-10-26', '2026-11-09', '2026-11-23']);
  const r = streak(S, 1, day(2026, 12, 1));
  assert.equal(r.n, 2); assert.deepEqual(r.rest, ['2026-11-16']); assert.equal(r.restThisMonth, false, 'сейчас декабрь');
  // выполнены 5.10, 19.10, 2.11, 7.12: пропуски 12.10 (окт), 26.10 (окт — второй) → серия 7.12 ← 30.11 (ноя, выходная) ← 23.11 (ноя) обрыв
  const S2 = withSessions(['2026-10-05', '2026-10-19', '2026-11-02', '2026-12-07']);
  assert.equal(streak(S2, 1, day(2026, 12, 9)).n, 1);
  // выходные в октябре и ноябре — серия держится
  const S3 = withSessions(['2026-10-05', '2026-10-19', '2026-10-26', '2026-11-09', '2026-11-16']);
  const r3 = streak(S3, 1, day(2026, 11, 17));
  assert.equal(r3.n, 5); assert.deepEqual(r3.rest, ['2026-11-02', '2026-10-12']);
});

test('weeksMet считает недели с выполненной целью', () => {
  const S = withSessions(['2026-12-14', '2026-12-16', '2026-12-22']);
  assert.equal(weeksMet(S, 2), 1); assert.equal(weeksMet(S, 1), 2);
});
