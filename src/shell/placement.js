// Placement test (team AC, task AC-4): 4 short tasks, one per area.
// Each runs a fast staircase (+1 level per correct answer, −1 per mistake) for a fixed
// number of rounds. Final level → tier → starting levels for the area's not-yet-played games.
import { G, gamesOfDir, tierOf, tierStart } from './registry.js';
import { playsN, lvOf, setLv } from './state.js';

// Highest starting tier the test can give (index 3 = tier 4)
export const MAX_TIER = 3;

export const PLAN = [
  { dir: 'log', id: 'seq' },
  { dir: 'math', id: 'speed' },
  { dir: 'mem', id: 'digits' },
  { dir: 'att', id: 'sw' },
];

// Engine options for task i
export function taskOptions(i) {
  const { id } = PLAN[i], p = G[id].placement;
  return { lv: p.start, rounds: p.rounds, up: 1, noTimer: true, placement: { i, n: PLAN.length } };
}

// Apply a task result: level lvEnd in the representative game
export function applyResult(S, i, lvEnd, now = Date.now()) {
  const { dir, id } = PLAN[i];
  const tier = Math.min(MAX_TIER, tierOf(id, lvEnd)); // the mini-task places into tiers 1–4 only (LG-5, MA-5, ME-6, AT-6)
  S.place[dir] = { tier, lv: lvEnd, at: now };
  const changed = [];
  for (const gid of gamesOfDir(dir)) {
    if (gid === id || playsN(S, gid) > 0) continue; // played games are left alone
    const lv = tierStart(gid, tier);
    if (lvOf(S, gid) !== lv) { setLv(S, gid, lv, now); changed.push([gid, lv]); }
  }
  return { dir, tier, changed };
}

export const placed = S => PLAN.every(p => S.place[p.dir]);
