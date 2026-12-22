// Badges (team RT, task RT-4). Only for regularity and variety, no penalties.
// A badge is granted once and kept in S.badges = {id: {at}}. Texts — content/*.json → badges.
import { IDS, DIRS, dirOf, tierOf } from './registry.js';
import { playsN, lvOf } from './state.js';
import { streak, weeksMet, sessionDays, monday } from './week.js';
import { dayKey } from '../shared/util.js';
import { COURSES } from '../courses/index.js';

export const BADGES = ['first', 'daily', 'puzzle', 'sess10', 'week', 'streak4', 'tier4', 'allDirs', 'course', 'duel'];

const CHECK = {
  first: S => IDS.some(id => playsN(S, id) > 0),
  daily: S => !!S.trained,
  puzzle: S => Object.keys(S.puzzle).length > 0,
  sess10: S => sessionDays(S) >= 10,
  week: S => weeksMet(S, S.prefs.goal) >= 1,
  streak4: (S, now) => streak(S, S.prefs.goal, now).n >= 4,
  tier4: S => IDS.some(id => lvOf(S, id) && tierOf(id, lvOf(S, id)) >= 3),
  allDirs: S => Object.values(S.dirs).some(w => DIRS.every(d => w[d])),
  course: S => COURSES.some(c => c.lessons.every((_, i) => S.course[`${c.id}.${i + 1}`])),
  duel: S => Object.keys(S.duel).length > 0,
};

// Mark the area as played this week (for "All-rounder")
export function markDir(S, id, now = new Date()) {
  const d = dirOf(id); if (!d) return;
  const k = dayKey(monday(now));
  (S.dirs[k] || (S.dirs[k] = {}))[d] = 1;
}

// Check and grant new badges. Returns the ids of newly earned badges.
export function award(S, now = new Date()) {
  const got = [];
  for (const id of BADGES) {
    if (S.badges[id]) continue;
    let ok = false;
    try { ok = CHECK[id](S, now); } catch (e) { ok = false; }
    if (ok) { S.badges[id] = { at: now.getTime() }; got.push(id); }
  }
  return got;
}

export const earnedCount = S => BADGES.filter(id => S.badges[id]).length;
