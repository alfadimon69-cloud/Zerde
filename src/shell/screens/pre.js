// Pre-game screen (team AC, task AC-3): 7 tiers with "what changes", exact level, auto-adjust.
import { app } from '../ctx.js';
import { $, esc, clamp } from '../../shared/util.js';
import { t, gameName, gameRule, catName, tierName, tierText } from '../../shared/i18n.js';
import { G, tierOf, tierRange, TIERS } from '../registry.js';
import { lvOf, playsN, setLv, setPref } from '../state.js';
import { stopRun } from '../engine.js';
import { track } from '../analytics.js';

export function openPre(id) {
  const S = app.S, g = G[id];
  stopRun(); app.show('pre');
  let lv = clamp(lvOf(S, id) || 1, 1, g.max);
  const auto = S.prefs.auto[id] !== false;
  const el = $('#pre');
  el.style.setProperty('--c', `var(--${g.cat})`);
  const stats = [S.top[id] ? t('lvReached', { n: S.top[id] }) : '', S.best[id] ? t('bestScore', { s: S.best[id] }) : '', playsN(S, id) ? t('played', { n: playsN(S, id) }) : ''].filter(Boolean);
  el.innerHTML = `<button class="ghost" id="preBack">← ${esc(t('back'))}</button><p class="sub">${esc(catName(g.cat))}</p><h1>${esc(gameName(id))}</h1><p>${esc(gameRule(id))}</p>
  <div class="lvpick">
    <h3 id="tierH">${esc(t('tierPick'))}</h3>
    <div class="tiers" role="radiogroup" aria-labelledby="tierH">${[...Array(TIERS)].map((_, i) => `<button type="button" role="radio" class="tierchip" data-tier="${i}"><b>${i + 1}</b><span>${esc(tierName(i))}</span></button>`).join('')}</div>
    <div class="tierinfo" aria-live="polite"><p class="sub" id="tierRange"></p><p id="tierText"></p></div>
    <details class="exact"${lv !== G[id].tiers[tierOf(id, lv)] ? ' open' : ''}><summary>${esc(t('lvExact'))}</summary>
      <div class="stepper"><button id="lvMinus" aria-label="−">−</button><output id="lvVal"></output><button id="lvPlus" aria-label="+">+</button></div>
      <input type="range" id="lvRange" min="1" max="${g.max}" value="${lv}" aria-label="${esc(t('lvTitle'))}"><div class="lvscale"><span>1</span><span>${g.max}</span></div>
    </details>
    <p class="sub">${esc(t('lvHint'))}</p>
  </div>
  <label class="tog"><input type="checkbox" id="autoLv" ${auto ? 'checked' : ''}><span><b>${esc(t('lvAuto'))}</b><small>${esc(t('lvAutoSub', { n: g.up || 2 }))}</small></span></label>
  <p class="sub">${stats.map(esc).join(' · ')}</p>
  <button class="big" id="preGo">${esc(t('start'))}</button>`;

  const set = v => {
    lv = clamp(v, 1, g.max);
    const ti = tierOf(id, lv), [a, b] = tierRange(id, ti);
    $('#lvVal').innerHTML = `${lv} <small>${esc(t('lvOf', { n: g.max }))}</small>`;
    $('#lvRange').value = lv; $('#lvMinus').disabled = lv <= 1; $('#lvPlus').disabled = lv >= g.max;
    el.querySelectorAll('.tierchip').forEach(x => { const on = +x.dataset.tier === ti; x.setAttribute('aria-checked', String(on)); x.tabIndex = on ? 0 : -1; });
    $('#tierRange').textContent = `${t('tierLabel', { n: ti + 1, name: tierName(ti) })} · ${t('tierOfGame', { a, b, max: g.max })}`;
    $('#tierText').textContent = tierText(id, ti);
  };
  set(lv);
  $('#lvMinus').onclick = () => set(lv - 1);
  $('#lvPlus').onclick = () => set(lv + 1);
  $('#lvRange').oninput = e => set(+e.target.value);
  el.querySelector('.tiers').addEventListener('click', e => { const b = e.target.closest('.tierchip'); if (b) set(G[id].tiers[+b.dataset.tier]); });
  el.querySelector('.tiers').addEventListener('keydown', e => {
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return;
    e.preventDefault(); const ti = clamp(tierOf(id, lv) + d, 0, TIERS - 1); set(G[id].tiers[ti]);
    el.querySelector(`.tierchip[data-tier="${ti}"]`).focus();
  });
  $('#preBack').onclick = () => app.show('home');
  $('#preGo').onclick = () => {
    const S = app.S; // the live state at click time (another tab may have updated it)
    const before = lvOf(S, id) || 1;
    if (lv !== before) track('level_change_manual', { game_id: id, level_from: before, level: lv, stage: tierOf(id, lv) + 1 });
    setLv(S, id, lv); S.prefs.auto = { ...S.prefs.auto, [id]: $('#autoLv').checked }; setPref(S, 'auto', S.prefs.auto);
    app.save(); app.start(id, { lv });
  };
}
