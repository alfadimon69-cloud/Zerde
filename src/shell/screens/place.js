// Placement test screen (team AC, task AC-4): intro and summary across the 4 areas.
import { app } from '../ctx.js';
import { $, esc } from '../../shared/util.js';
import { t, dirName, tierName, gameName } from '../../shared/i18n.js';
import { glyph } from '../../shared/shapes.js';
import { PLAN, taskOptions } from '../placement.js';
import { track } from '../analytics.js';
import { dirTier } from './home.js';

export function openPlacement(summary = false) {
  const S = app.S, el = $('#place');
  app.show('place');
  if (!summary) {
    el.innerHTML = `<button class="ghost" id="plBack">← ${esc(t('back'))}</button><h1>${esc(t('placeTitle'))}</h1><p>${esc(t('placeIntro'))}</p>
      <ol class="plan">${PLAN.map(p => `<li style="--c:var(--${p.dir})">${glyph(p.dir)}<b>${esc(dirName(p.dir))}</b><span>${esc(gameName(p.id))}</span></li>`).join('')}</ol>
      <div class="rbtns left"><button class="big" id="plGo">${esc(t('placeGo'))}</button><button class="ghost" id="plSkip">${esc(t('placeSkip'))}</button></div>`;
    $('#plBack').onclick = $('#plSkip').onclick = () => { track('placement_skip', {}); app.show('home'); };
    $('#plGo').onclick = () => { track('placement_start', {}); app.start(PLAN[0].id, taskOptions(0)); };
    return;
  }
  track('placement_finish', Object.fromEntries(PLAN.map(p => [p.dir, S.place[p.dir] ? S.place[p.dir].tier + 1 : 0])));
  el.innerHTML = `<h1>${esc(t('placeDone'))}</h1>
    <ul class="plan done">${PLAN.map(p => { const r = S.place[p.dir], ti = dirTier(S, p.dir); return `<li style="--c:var(--${p.dir})">${glyph(p.dir)}<b>${esc(dirName(p.dir))}</b><span>${ti != null ? esc(t('tierLabel', { n: ti + 1, name: tierName(ti) })) : '—'}</span>${r ? `<small>${esc(t('placeLv', { lv: r.lv, g: gameName(p.id) }))}</small>` : ''}</li>`; }).join('')}</ul>
    <div class="rbtns left"><button class="big" id="plHome">${esc(t('placeHome'))}</button></div>`;
  $('#plHome').onclick = () => app.show('home');
}
