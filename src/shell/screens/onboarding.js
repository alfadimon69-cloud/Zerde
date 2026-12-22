// Onboarding (team AC, task AC-1): 3 steps, under 30 seconds to the first game.
// 1) what it is + language → 2) weekly goal + calm mode → 3) first workout or placement test.
import { app } from '../ctx.js';
import { $, esc } from '../../shared/util.js';
import { t } from '../../shared/i18n.js';
import { setPref } from '../state.js';
import { seg } from '../ui.js';
import { track } from '../analytics.js';

let step = 1;
export const LANG_OPTS = [['ru', 'Русский'], ['kz', 'Қазақша'], ['en', 'English']];
export const goalOpts = () => [[2, t('goalOpt', { n: 2 })], [3, t('goalOpt', { n: 3 })], [5, t('goalOpt5', { n: 5 })]];

export function renderOnb() {
  const S = app.S, el = $('#onb');
  el.hidden = !!S.onb.done;
  if (S.onb.done) return;
  const dots = [1, 2, 3].map(i => `<i class="${i <= step ? 'on' : ''}"></i>`).join('');
  let body = '';
  if (step === 1) {
    body = `<h2>${esc(t('onb1Title'))}</h2><p>${esc(t('onb1Text'))}</p>${seg('lang', LANG_OPTS, S.prefs.lang)}
      <button class="big" id="onbNext">${esc(t('next'))}</button>`;
  } else if (step === 2) {
    body = `<h2>${esc(t('onb2Title'))}</h2><p>${esc(t('onb2Text'))}</p>${seg('goal', goalOpts(), S.prefs.goal)}<p class="hint">${esc(t('goalHint'))}</p>
      <label class="tog"><input type="checkbox" id="onbCalm" ${S.prefs.calm ? 'checked' : ''}><span><b>${esc(t('calm'))}</b><small>${esc(t('calmSub'))}</small></span></label>
      <button class="big" id="onbNext">${esc(t('next'))}</button>`;
  } else {
    body = `<h2>${esc(t('onb3Title'))}</h2><div class="onbch"><button class="big" id="onbGo">${esc(t('onbStart'))}</button><button class="ghost" id="onbPlace">${esc(t('onbPlace'))}</button></div><p class="hint">${esc(t('onbPlaceSub'))}</p>`;
  }
  el.innerHTML = `<div class="onbin" role="region" aria-label="${esc(t('welcome'))}"><p class="onbstep"><span class="dots" aria-hidden="true">${dots}</span>${esc(t('onbStep', { i: step }))}</p>${body}</div>`;
}

export function finishOnb(choice) {
  const S = app.S;
  if (S.onb.done) return;
  S.onb = { done: true, at: Date.now() };
  app.save();
  track('onboarding_done', { choice, step });
}

// Onboarding handlers (called from click delegation on the home screen)
export function onbClick(e) {
  const S = app.S;
  if (e.target.closest('#onbNext')) {
    if (step === 2) { const c = $('#onbCalm'); if (c) setPref(S, 'calm', c.checked); app.save(); app.refreshTop(); }
    track('onboarding_step', { step }); step = Math.min(3, step + 1); renderOnb();
    const f = $('#onb button'); if (f) f.focus({ preventScroll: true });
    return true;
  }
  if (e.target.closest('#onbGo')) { finishOnb('train'); app.startTraining(); return true; }
  if (e.target.closest('#onbPlace')) { finishOnb('place'); app.openPlacement(); return true; }
  return false;
}
export const resetOnbStep = () => { step = 1; };
