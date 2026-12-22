// Recording a game result in progress (teams PL, RT, AC). A pure function over state — covered by unit tests.
// v2 rules are kept: XP, sessions, daily puzzle, duels, lessons, level/best/first level.
// New: "last result" for comparison (AC-5), weekly areas and badges (RT-4), placement test (AC-4).
import { dayKey } from '../shared/util.js';
import { ginc, playsN, setLv } from './state.js';
import { tierOf } from './registry.js';
import { xpFor, verdict } from './stair.js';
import { markDir, award } from './badges.js';
import { applyResult } from './placement.js';
import { courseById } from '../courses/index.js';

// Seconds per answer, one decimal (the "speed" of AC-5); null when nothing was answered
export const spa = sum => (sum.n ? Math.round(sum.ms / sum.n / 100) / 10 : null);

export function applyFinish(S, sum, now = new Date()) {
  const k = dayKey(now), at = now.getTime(), xp = xpFor(sum.score);
  const out = { xp, day: k, kind: 'game', record: false, prev: null, tierFrom: null, tierTo: null, badges: [] };
  ginc(S, 'xp', null, xp);
  ginc(S, 'days', k, xp);
  if (sum.n) { ginc(S, 'sess', k, 1); markDir(S, sum.id, now); }

  if (sum.daily) {
    out.kind = 'daily';
    const secs = Math.round(sum.ms / 1000), solved = sum.ok > 0;
    if (solved && S.puzzle[k] == null) S.puzzle[k] = secs;
    out.solved = solved; out.puzzle = S.puzzle[k] ?? null;
  } else if (sum.duel) {
    out.kind = 'duel';
    const cd = sum.duel.code, prev = S.duel[cd];
    if (prev == null || sum.score > prev) S.duel[cd] = sum.score;
    out.duelPrev = prev ?? null; out.duelBest = S.duel[cd];
  } else if (sum.lesson) {
    out.kind = 'lesson';
    const c = courseById(sum.course || 'loci');
    out.pass = sum.acc >= (c ? c.pass : 60);
    if (out.pass) S.course[`${c ? c.id : 'loci'}.${sum.lesson}`] = 1;
  } else {
    const id = sum.id;
    out.prev = S.last[id] || null;
    out.tierFrom = tierOf(id, sum.lv0); // the tier grew during this game, not by manual choice
    out.tierTo = tierOf(id, sum.lv);
    setLv(S, id, sum.lv, at);
    S.top[id] = Math.max(S.top[id] || 0, sum.lv0, sum.lv);
    ginc(S, 'plays', id, 1);
    if (S.first[id] == null) S.first[id] = { v: sum.lv, at };
    if (sum.score > (S.best[id] || 0)) { out.record = sum.score > 0 && playsN(S, id) > 1; S.best[id] = sum.score; }
    S.last[id] = { score: sum.score, acc: sum.acc, lv: sum.lv, spa: spa(sum), at };
    out.head = verdict(sum.acc, out.record);
    if (sum.queue && sum.queue.i >= sum.queue.ids.length - 1) { S.trained = k; out.trainedNow = true; }
    if (sum.placement) { out.kind = 'placement'; out.place = applyResult(S, sum.placement.i, sum.lv, at); }
  }
  out.badges = award(S, now);
  return out;
}

// Difference from last time for the result screen: [{key, from, to, d}]
export function deltas(prev, sum) {
  if (!prev) return null;
  const rows = [['dAcc', prev.acc, sum.acc], ['dLevel', prev.lv, sum.lv], ['dScore', prev.score, sum.score]];
  const now = spa(sum);
  if (prev.spa != null && now != null) rows.push(['dSpeed', prev.spa, now]);
  // d > 0 always means "better": for seconds per answer smaller is better
  return rows.map(([key, from, to]) => ({ key, from, to, d: key === 'dSpeed' ? Math.round((from - to) * 10) / 10 : to - from }));
}
