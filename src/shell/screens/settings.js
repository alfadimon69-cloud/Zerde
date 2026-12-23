// Settings (teams AC, RT, ID): language, goal, calm mode, sound, calendar reminder,
// "My data" (download / delete), progress reset and — behind a flag — the account prototype.
import { app } from '../ctx.js';
import { $, esc, dayKey } from '../../shared/util.js';
import { t, C } from '../../shared/i18n.js';
import { seg, download, toast, armed, copyText } from '../ui.js';
import { LANG_OPTS, goalOpts } from './onboarding.js';
import { exportJson, wipeAll, fresh, setPref } from '../state.js';
import { makeIcs, googleCalendarUrl } from '../calendar.js';
import { flag } from '../flags.js';
import { track } from '../analytics.js';
import { requestCode, verifyCode, syncNow, logout, deleteAccount } from '../account/online.js';

let pendingEmail = '';

function accountBlock() {
  const S = app.S;
  if (!flag('accounts')) return '';
  let inner;
  if (S.account) {
    const when = S.account.syncedAt ? new Date(S.account.syncedAt).toLocaleString() : '—';
    inner = `<p><b>${esc(t('accSigned', { e: S.account.email }))}</b></p><p class="sub">${esc(t('accSynced'))}: ${esc(when)}</p>
      <div class="rbtns left"><button class="big" id="accSync">${esc(t('accSync'))}</button><button class="ghost" id="accOut">${esc(t('accLogout'))}</button><button class="ghost danger" id="accDel">${esc(t('accDelete'))}</button></div>`;
  } else if (pendingEmail) {
    inner = `<form class="dform" id="accVerify"><label><span>${esc(t('accCode'))}</span><input id="accCodeIn" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required></label><button class="big">${esc(t('accLogin'))}</button></form>`;
  } else {
    inner = `<form class="dform" id="accReq"><label><span>${esc(t('accEmail'))}</span><input id="accEmailIn" type="email" autocomplete="email" required maxlength="120"></label><button class="big">${esc(t('accSend'))}</button></form>`;
  }
  return `<div class="srow acc"><h3>${esc(t('accTitle'))}</h3><p class="sub">${esc(t('accSub'))}</p>${inner}<p class="sub" id="accMsg" aria-live="polite"></p></div>`;
}

export function renderSet() {
  const S = app.S, rem = S.prefs.remind, wdn = C('weekdays');
  $('#set').innerHTML = `<h1>${esc(t('settings'))}</h1>
  <div class="srow"><h3>${esc(t('language'))}</h3>${seg('lang', LANG_OPTS, S.prefs.lang)}</div>
  <div class="srow"><h3>${esc(t('weekGoal'))}</h3>${seg('goal', goalOpts(), S.prefs.goal)}<p class="sub">${esc(t('goalHint'))}</p></div>
  <div class="srow"><h3>${esc(t('calm'))}</h3>${seg('calm', [[1, t('on')], [0, t('off')]], S.prefs.calm ? 1 : 0)}<p class="sub">${esc(t('calmSub'))}</p></div>
  <div class="srow"><h3>${esc(t('sound'))}</h3>${seg('mute', [[0, t('on')], [1, t('off')]], S.prefs.mute ? 1 : 0)}</div>
  <div class="srow rem"><h3>${esc(t('remTitle'))}</h3><p class="sub">${esc(t('remSub'))}</p>
    <fieldset class="days"><legend class="sub">${esc(t('remDays'))}</legend>${wdn.map((d, i) => `<label class="chip"><input type="checkbox" name="remDay" value="${i}" ${rem.days.includes(i) ? 'checked' : ''}><span>${esc(d)}</span></label>`).join('')}</fieldset>
    <label class="time"><span class="sub">${esc(t('remTime'))}</span><input type="time" id="remTime" value="${esc(rem.time)}" required></label>
    <button class="big" id="remAdd">${esc(t('remAdd'))}</button><p class="sub" id="remMsg" aria-live="polite"></p><p class="remalt" id="remAlt" hidden></p></div>
  ${accountBlock()}
  <div class="srow"><h3>${esc(t('dataTitle'))}</h3><p class="sub">${esc(t('dataSub'))}</p><p class="sub">${esc(t('dataNote'))}</p>
    <div class="rbtns left"><button class="ghost" id="exportBtn">${esc(t('exportBtn'))}</button><button class="ghost" id="copyDataBtn">${esc(t('copyData'))}</button><button class="ghost danger" id="resetBtn">${esc(t('resetAll'))}</button><button class="ghost danger" id="wipeBtn">${esc(t('deleteAll'))}</button></div>
    <p class="sub" id="resetMsg" aria-live="polite"></p></div>
  <p class="sub">${esc(t('versionLbl', { v: app.version }))}</p>`;
}

function saveRemind() {
  const S = app.S;
  const days = [...document.querySelectorAll('input[name=remDay]:checked')].map(x => +x.value).filter(d => Number.isInteger(d) && d >= 0 && d <= 6);
  const raw = $('#remTime').value, time = /^([01]\d|2[0-3]):[0-5]\d$/.test(raw) ? raw : '19:00';
  setPref(S, 'remind', { days, time }); app.save();
  return { days, time };
}

export function initSettings() {
  const el = $('#set');
  el.addEventListener('change', e => { if (e.target.name === 'remDay' || e.target.id === 'remTime') saveRemind(); });
  el.addEventListener('click', e => {
    const S = app.S;
    if (e.target.closest('#remAdd')) {
      const { days, time } = saveRemind();
      if (!days.length) { $('#remMsg').textContent = t('remNoDays'); return; }
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) { $('#remMsg').textContent = t('remTime'); return; }
      const ev = { days, time, title: t('remEvent'), text: t('remEventText'), url: /^https?:/.test(location.protocol) ? location.origin + location.pathname : '' };
      download('zerde.ics', makeIcs(ev), 'text/calendar;charset=utf-8').then(r => { if (r === 'saved' || r === 'started') $('#remMsg').textContent = t('remDone'); });
      // downloads are blocked in some embedded viewers: always offer the calendar link as well (a plain link opens outside)
      const alt = $('#remAlt'); alt.hidden = false;
      alt.innerHTML = `<span class="sub">${esc(t('remHint'))}</span> <a href="${esc(googleCalendarUrl(ev))}" target="_blank" rel="noopener noreferrer">${esc(t('remGoogle'))}</a>`;
      track('reminder_set', { days: days.length, time });
    } else if (e.target.closest('#exportBtn')) {
      download(`zerde-${dayKey()}.json`, exportJson(S, { version: app.version }), 'application/json').then(r => { if (r === 'unavailable') $('#resetMsg').textContent = t('exportAlt'); });
      track('data_export', {});
    } else if (e.target.closest('#copyDataBtn')) {
      copyText(exportJson(S, { version: app.version })).then(ok => { $('#resetMsg').textContent = ok ? t('copiedData') : t('copied') + '?'; });
      track('data_copy', {});
    } else if (e.target.closest('#resetBtn')) {
      armed(e.target.closest('#resetBtn'), t('resetSure'), () => {
        const keep = { prefs: S.prefs, onb: S.onb, device: S.device, account: S.account };
        app.S = Object.assign(fresh(keep.device), keep); app.save(); app.refreshTop(); renderSet();
        $('#resetMsg').textContent = t('resetDone'); track('progress_reset', {});
      });
    } else if (e.target.closest('#wipeBtn')) {
      armed(e.target.closest('#wipeBtn'), t('deleteSure'), () => {
        track('data_delete', {});
        wipeAll(app.storage);
        app.S = fresh(); app.S.prefs.lang = S.prefs.lang; app.save();
        toast(t('deleteDone')); app.reload();
      });
    } else if (e.target.closest('#accSync')) {
      syncNow().then(r => { renderSet(); const m = $('#accMsg'); if (m) m.textContent = r.ok ? t('accSynced') : t('syncErr', { e: r.error }); app.refreshTop(); });
    } else if (e.target.closest('#accDel')) {
      armed(e.target.closest('#accDel'), t('accDeleteSure'), () => deleteAccount().then(() => { pendingEmail = ''; renderSet(); $('#accMsg').textContent = t('accDeleted'); }));
    } else if (e.target.closest('#accOut')) {
      logout().then(() => { pendingEmail = ''; renderSet(); });
    }
  });
  el.addEventListener('submit', async e => {
    e.preventDefault();
    const btn = e.target.querySelector('button');
    if (btn && btn.disabled) return; // a second tap while the first request is running
    if (btn) { btn.disabled = true; setTimeout(() => { if (btn.isConnected) btn.disabled = false; }, 1500); }
    if (e.target.id === 'accReq') {
      const email = $('#accEmailIn').value.trim(), r = await requestCode(email);
      if (!r.ok) { $('#accMsg').textContent = r.error === 'rate' ? t('accRate') : t('accBadEmail'); return; }
      pendingEmail = email; renderSet();
      $('#accMsg').textContent = t('accDemoCode', { c: r.demoCode });
      $('#accCodeIn').focus();
    } else if (e.target.id === 'accVerify') {
      const r = await verifyCode(pendingEmail, $('#accCodeIn').value);
      if (!r.ok) { $('#accMsg').textContent = t('accBad'); return; }
      pendingEmail = ''; const s = await syncNow(); renderSet();
      $('#accMsg').textContent = s.ok ? t('accSynced') : t('syncErr', { e: s.error }); app.refreshTop();
    }
  });
}
