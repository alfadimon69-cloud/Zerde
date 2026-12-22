// Home screen (team AC, task AC-2): one main button, tiers for 4 areas, secondary daily puzzle, catalog, "More".
import { app } from '../ctx.js';
import { $, esc, clock, dayKey } from '../../shared/util.js';
import { t, gameName, gameRule, dirName, catName, tierName } from '../../shared/i18n.js';
import { glyph } from '../../shared/shapes.js';
import { G, DIRS, gamesOfDir, extraGames, tierOf, todayTrio, DUEL, VISIBLE } from '../registry.js';
import { lvOf, playsN, totalPlays } from '../state.js';
import { weekNow, streak } from '../week.js';
import { placed } from '../placement.js';
import { renderOnb } from './onboarding.js';
import { renderCourseCard } from './lesson.js';

// Area tier: the highest among played games, otherwise from the placement test
export function dirTier(S, d) {
  const played = gamesOfDir(d).filter(id => playsN(S, id) > 0);
  if (played.length) return Math.max(...played.map(id => tierOf(id, lvOf(S, id) || 1)));
  return S.place[d] ? S.place[d].tier : null;
}

export function gameCard(S, id) {
  const g = G[id], lv = lvOf(S, id) || 1, ti = tierOf(id, lv);
  const isNew = g.isNew && !playsN(S, id);
  const ticks = g.tiers.slice(1).map(x => `<b style="left:${((x - 1) / g.max * 100).toFixed(1)}%"></b>`).join('');
  return `<button class="gc" data-id="${id}" style="--c:var(--${g.cat})"><b>${esc(gameName(id))}${isNew ? ` <i class="new">${esc(t('newG'))}</i>` : ''}</b><span>${esc(gameRule(id))}</span>`
    + `<em>${esc(t('tierLabel', { n: ti + 1, name: tierName(ti) }))}</em>`
    + `<div class="lvbar" title="${esc(t('cardLv', { lv, max: g.max }))}"><i style="width:${Math.round(lv / g.max * 100)}%"></i>${ticks}</div>`
    + `<small class="lvtxt">${esc(t('cardLv', { lv, max: g.max }))}</small></button>`;
}

export function renderHome() {
  const S = app.S;
  renderOnb();
  const trio = todayTrio(), k = dayKey(), done = S.trained === k, w = weekNow(S);
  $('#trio').innerHTML = trio.map(id => { const g = G[id]; return `<div class="tri" style="--c:var(--${g.cat})">${glyph(g.cat)}<b>${esc(gameName(id))}</b><span>${esc(catName(g.cat))}</span></div>`; }).join('');
  $('#trainBtn').textContent = done ? t('trainRepeat') : t('start');
  const st = streak(S, S.prefs.goal).n;
  $('#trainNote').textContent = (done ? t('trainDoneToday', { n: w, g: S.prefs.goal }) : `${t('dailyNote')} · ${t('weekGoal').toLowerCase()}: ${t('weekProg', { n: w, g: S.prefs.goal })}`) + (st ? ` · ${t('streakHome', { n: st })}` : '');
  const ps = S.puzzle[k];
  $('#pzState').textContent = ps != null ? t('solved', { t: clock(ps * 1000) }) : t('puzzleSub');
  $('#pzBtn').textContent = ps != null ? t('again') : t('solve');

  // Placement test prompt — while the test isn't done, there are few plays and the user hasn't postponed it
  const cta = $('#placeCta');
  cta.hidden = !S.onb.done || placed(S) || !!S.prefs.placeHide || totalPlays(S) >= 12;
  if (!cta.hidden) cta.innerHTML = `<div class="ctabox"><div><h2>${esc(t('placeCta'))}</h2><p>${esc(t('placeCtaSub'))}</p></div><div class="rbtns"><button class="ghost strong" id="placeGo">${esc(t('placeGo'))}</button><button class="ghost" id="placeLater">${esc(t('later'))}</button></div></div>`;

  // Summary next to the main button: where I am in each of the 4 areas (H4). Tapping a row scrolls to its games.
  $('#tierSum').innerHTML = `<h2 id="tierSumH">${esc(t('myTiers'))}</h2><ul>${DIRS.map(d => {
    const ti = dirTier(S, d);
    const pips = [...Array(7)].map((_, i) => `<i class="${ti != null && i <= ti ? 'on' : ''}"></i>`).join('');
    return `<li><a href="#dir-${d}" class="tsrow" style="--c:var(--${d})">${glyph(d)}<span><b>${esc(dirName(d))}</b><small>${esc(ti == null ? t('dirNone') : t('tierLabel', { n: ti + 1, name: tierName(ti) }))}</small></span><span class="pips" aria-hidden="true">${pips}</span></a></li>`;
  }).join('')}</ul>`;

  $('#dirs').innerHTML = `<h2>${esc(t('catalog'))}</h2>` + DIRS.map(d => {
    const ti = dirTier(S, d), ids = gamesOfDir(d);
    const sub = ti == null ? t('dirNone') : t('tierLabel', { n: ti + 1, name: tierName(ti) });
    const pips = [...Array(7)].map((_, i) => `<i class="${ti != null && i <= ti ? 'on' : ''}"></i>`).join('');
    return `<section class="dir" id="dir-${d}" tabindex="-1" style="--c:var(--${d})" data-dir="${d}"><header class="dhd">${glyph(d)}<div><h3>${esc(dirName(d))}</h3><p>${esc(sub)}</p></div><div class="pips" role="img" aria-label="${esc(ti == null ? t('dirNone') : t('tierShort', { n: ti + 1 }))}">${pips}</div></header>`
      + `<div class="gl">${ids.map(id => gameCard(S, id)).join('')}</div></section>`;
  }).join('');

  renderCourseCard($('#course'));
  $('#duelBox').innerHTML = `<div class="dhead"><h2>${esc(t('duelTitle'))}</h2><p>${esc(t('duelSub'))}</p></div>
   <div class="dform"><label><span>${esc(t('duelGame'))}</span><select id="duelSel">${Object.values(DUEL).filter(id => VISIBLE.has(id)).map(id => `<option value="${id}">${esc(gameName(id))}</option>`).join('')}</select></label><button class="big" id="duelNew">${esc(t('duelCreate'))}</button></div>
   <div class="dform"><label><span>${esc(t('duelCode'))}</span><input id="duelIn" placeholder="QS6-4821" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="300" inputmode="text" aria-describedby="duelHint duelErr"></label><button class="big alt" id="duelGo">${esc(t('duelAccept'))}</button></div><p class="dhint" id="duelHint" aria-live="polite"></p><p class="derr" id="duelErr" aria-live="polite"></p>`;
  $('#extra').innerHTML = extraGames().map(id => gameCard(S, id)).join('');
}
