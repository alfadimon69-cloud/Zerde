// Progress (teams RT and AC): rank, weekly goal, streak with a rest week, badges, growth per game.
import { app } from '../ctx.js';
import { $, esc, fmt, pad, dayKey } from '../../shared/util.js';
import { t, C, gameName, catName } from '../../shared/i18n.js';
import { glyph } from '../../shared/shapes.js';
import { G, IDS, CAT_ORDER } from '../registry.js';
import { xpTotal, dayXp, sessN, playsN, totalPlays, lvOf, firstOf } from '../state.js';
import { monday, addDays, weekCount, weekNow, streak, SESSION_GAMES } from '../week.js';
import { BADGES, earnedCount } from '../badges.js';
import { RANK_XP } from '../ranks.js';

export function renderStats() {
  const S = app.S, xp = xpTotal(S), goal = S.prefs.goal;
  const ri0 = RANK_XP.findLastIndex(x => xp >= x), nx = RANK_XP[ri0 + 1];
  const rankName = i => C('ranks.' + i);
  const wdn = C('weekdays'), wd = d => wdn[(d.getDay() + 6) % 7];
  const days = [...Array(7)].map((_, i) => { const d = addDays(new Date(), -6 + i); return [d, dayXp(S, dayKey(d))]; });
  const mx = Math.max(1, ...days.map(x => x[1]));
  const tried = IDS.filter(id => playsN(S, id) > 0).length, w = weekNow(S), m = monday();
  const pct = nx != null ? Math.round((xp - RANK_XP[ri0]) / (nx - RANK_XP[ri0]) * 100) : 100;
  const wk = [...Array(7)].map((_, i) => { const d = addDays(m, i), s = sessN(S, dayKey(d)) >= SESSION_GAMES, today = dayKey(d) === dayKey(); return `<span class="wd${s ? ' on' : ''}${today ? ' today' : ''}"><i></i>${esc(wd(d))}</span>`; }).join('');
  const weeks = [...Array(8)].map((_, i) => { const d = addDays(m, -7 * (7 - i)); return [d, weekCount(S, d)]; });
  const st = streak(S, goal);
  const badges = BADGES.map(b => { const got = S.badges[b]; return `<li class="badge${got ? ' got' : ''}"><i aria-hidden="true">${got ? '★' : '☆'}</i><b>${esc(C(`badges.${b}.name`))}</b><small>${esc(C(`badges.${b}.desc`))}</small>${got ? `<span class="sr">${esc(t('badgeGot'))}</span>` : ''}</li>`; }).join('');

  $('#stats').innerHTML = `<div><p class="sub">${esc(t('rank'))}</p><h1>${esc(rankName(ri0))}</h1><div class="rankbar"><i style="width:${pct}%"></i></div><p class="sub">${esc(nx != null ? t('rankNext', { r: rankName(ri0 + 1), n: fmt(nx - xp) }) : t('rankMax'))}</p></div>
  <div class="wgoal${w >= goal ? ' met' : ''}"><div><p class="sub">${esc(t('weekGoal'))}</p><h2>${esc(t('weekProg', { n: w, g: goal }))}</h2><p class="sub">${esc(w >= goal ? t('weekDone') : t('weekLeft', { n: goal - w }))}</p></div><div class="wdays">${wk}</div><p class="sub small">${esc(t('sessNote'))}</p></div>
  <div class="streak"><div><p class="sub">${esc(t('streakTitle'))}</p><h2>${st.n ? esc(t('streakN', { n: st.n })) : esc(t('streakNone'))}</h2></div><p class="sub">${esc(st.restThisMonth ? t('restUsed') : t('restFree'))} · ${esc(t('restRule'))}</p></div>
  <div class="kpis"><div class="kpi"><b>${fmt(xp)}</b><span>${esc(t('xpTotal'))}</span></div><div class="kpi"><b>${st.n}</b><span>${esc(t('weeksRow'))}</span></div><div class="kpi"><b>${totalPlays(S)}</b><span>${esc(t('sessions'))}</span></div><div class="kpi"><b>${tried} / ${IDS.length}</b><span>${esc(t('tried'))}</span></div></div>
  <div><h2>${esc(t('badgesTitle'))} <small class="sub">${esc(t('badgesCount', { n: earnedCount(S), m: BADGES.length }))}</small></h2><ul class="badges">${badges}</ul></div>
  <div><h2>${esc(t('weeksHist'))}</h2><div class="rows">${weeks.map(([d, v]) => `<div class="row"><span>${d.getDate()}.${pad(d.getMonth() + 1)}</span><div class="bar"><i style="width:${Math.round(Math.min(7, v) / 7 * 100)}%;${v >= goal ? '' : 'opacity:.55'}"></i><b class="gm" style="left:${goal / 7 * 100}%"></b></div><em>${v} / ${goal}</em></div>`).join('')}</div></div>
  <div><h2>${esc(t('week'))}</h2><div class="rows">${days.map(([d, v]) => `<div class="row"><span>${esc(wd(d))} ${d.getDate()}</span><div class="bar"><i style="width:${Math.round(v / mx * 100)}%"></i></div><em>${v}</em></div>`).join('')}</div></div>
  <div><h2>${esc(t('growth'))}</h2><p class="sub" style="margin-bottom:14px">${esc(t('growthHint'))}</p><div class="rows" style="gap:22px">${CAT_ORDER.map(cat => `<div class="scat" style="--c:var(--${cat})"><h3>${glyph(cat)}${esc(catName(cat))}</h3>${IDS.filter(i => G[i].cat === cat).map(id => {
    const g = G[id], lv = lvOf(S, id) || 1, f = firstOf(S, id);
    return `<div class="row"><span>${esc(gameName(id))}</span><div class="bar">${f != null ? `<i class="f0" style="width:${Math.round(f / g.max * 100)}%"></i>` : ''}<i style="width:${Math.round(lv / g.max * 100)}%"></i></div><em>${playsN(S, id) ? (f != null && f !== lv ? f + ' → ' + lv : esc(t('level')) + ' ' + lv) : esc(t('notYet'))}</em></div>`;
  }).join('')}</div>`).join('')}</div></div>`;
}
