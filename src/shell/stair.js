// Difficulty and scoring rules (team PL). Pure functions — covered by unit tests.
// Staircase: after `up` correct answers in a row the level goes +1, after a mistake −1 (only with "Adjust level" on).

export const pointsFor = lv => Math.round(10 * (1 + lv / 4));

// st — state {lv, streak}; returns the new state
export function step(st, ok, { up = 2, max, auto = true } = {}) {
  let { lv, streak } = st;
  if (ok) {
    streak++;
    if (auto && streak >= up) { lv = Math.min(max, lv + 1); streak = 0; }
  } else {
    streak = 0;
    if (auto) lv = Math.max(1, lv - 1);
  }
  return { lv, streak };
}

export const xpFor = score => Math.round(score / 10) + 5;

// Pause after an answer, ms (as in v2)
export function pauseAfter(o, g, calm) {
  return (o.wait ?? (o.show ? 1500 : (g.gap ?? 700))) * (calm ? 1.3 : 1);
}

// Result heading: record → 'best', otherwise by accuracy
export function verdict(acc, record) {
  return record ? 'best' : acc >= 80 ? 'great' : acc >= 55 ? 'good' : 'grow';
}
