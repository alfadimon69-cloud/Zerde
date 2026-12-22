// Weeks, weekly goal and streak (team RT, tasks RT-1, RT-2).
// A week runs Monday to Sunday. A session is a day with 3 or more games finished.
// Week streak: how many weeks in a row the goal was met. One week per calendar month may be a "rest week":
// not met, but it doesn't break the streak. A week's month is the month of its Monday.
import { dayKey, pad } from '../shared/util.js';
import { sessN } from './state.js';

export const SESSION_GAMES = 3;

export function monday(d = new Date()) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
}
export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const monthKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;

export function weekCount(S, m) {
  let n = 0;
  for (let i = 0; i < 7; i++) if (sessN(S, dayKey(addDays(m, i))) >= SESSION_GAMES) n++;
  return n;
}
export const weekNow = (S, now = new Date()) => weekCount(S, monday(now));

// As in v2: weeks in a row with the goal met (the current week counts once the goal is met)
export function weeksRow(S, goal, now = new Date()) {
  let m = monday(now), n = 0;
  if (weekCount(S, m) < goal) m = addDays(m, -7);
  while (weekCount(S, m) >= goal && n < 520) { n++; m = addDays(m, -7); }
  return n;
}

// First week with any sessions or plays (no streak is searched before it)
function firstWeek(S) {
  const keys = Object.keys(S.sess).filter(k => sessN(S, k) > 0).sort();
  if (!keys.length) return null;
  const [y, mo, d] = keys[0].split('-').map(Number);
  return monday(new Date(y, mo - 1, d));
}

// Streak with a rest week (RT-2). Returns {n, rest: [Mondays of rest weeks], restThisMonth}
export function streak(S, goal, now = new Date()) {
  const start = firstWeek(S), cur = monday(now), res = { n: 0, rest: [], restThisMonth: false };
  if (!start) return res;
  let m = cur;
  if (weekCount(S, m) < goal) m = addDays(m, -7); // the current week is still going — it doesn't break the streak
  const used = new Set(), seq = [];
  for (let guard = 0; guard < 520 && m >= start; guard++, m = addDays(m, -7)) {
    if (weekCount(S, m) >= goal) { seq.push(['met', m]); continue; }
    const mk = monthKey(m);
    if (used.has(mk)) break;
    used.add(mk); seq.push(['rest', m]);
  }
  while (seq.length && seq[seq.length - 1][0] === 'rest') seq.pop(); // a rest week at the start of a streak saves nothing
  res.n = seq.filter(x => x[0] === 'met').length;
  res.rest = seq.filter(x => x[0] === 'rest').map(x => dayKey(x[1]));
  if (res.n === 0) res.rest = [];
  const mkNow = monthKey(now);
  res.restThisMonth = res.rest.some(k => k.slice(0, 7) === mkNow);
  return res;
}

// How many weeks in history met the goal (for the "Weekly goal" badge)
export function weeksMet(S, goal) {
  const weeks = new Map();
  for (const k of Object.keys(S.sess)) {
    if (sessN(S, k) < SESSION_GAMES) continue;
    const [y, mo, d] = k.split('-').map(Number);
    const mk = dayKey(monday(new Date(y, mo - 1, d)));
    weeks.set(mk, (weeks.get(mk) || 0) + 1);
  }
  let n = 0; for (const v of weeks.values()) if (v >= goal) n++;
  return n;
}
export const sessionDays = S => Object.keys(S.sess).filter(k => sessN(S, k) >= SESSION_GAMES).length;
