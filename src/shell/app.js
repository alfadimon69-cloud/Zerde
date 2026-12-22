// Zerde shell entry point (team PL): data loading, navigation, events, wiring screens to the engine.
import { app, pickStorage } from './ctx.js';
import { $ } from '../shared/util.js';
import { t, LANGS, setLang, curLang, gameName, gameRule, tierName } from '../shared/i18n.js';
import { setTimeFactor } from '../shared/timing.js';
import { setMuted } from '../shared/sound.js';
import { countSol } from '../games/logic/sudoku.js';
import { load, xpTotal, lvOf, setPref, fresh, KEY } from './state.js';
import * as state from './state.js';
import { G, IDS, todayTrio, tierOf } from './registry.js';
import { setLimits } from './sanitize.js';
import { initEngine, startGame, stopRun, current, inDuel, _debug } from './engine.js';
import { applyFinish } from './progress.js';
import { award } from './badges.js';
import { weekNow } from './week.js';
import { parseCode, makeDuel, findCode } from './duel.js';
import { initFlags, flag } from './flags.js';
import { initAnalytics, track } from './analytics.js';
import { renderHome } from './screens/home.js';
import { onbClick, finishOnb } from './screens/onboarding.js';
import { openPre } from './screens/pre.js';
import { renderResult } from './screens/results.js';
import { renderStats } from './screens/stats.js';
import { renderSet, initSettings } from './screens/settings.js';
import { initHostDownloads, toast } from './ui.js';
import { renderSci } from './screens/science.js';
import { openLesson } from './screens/lesson.js';
import { COURSES } from '../courses/index.js';
import { openPlacement } from './screens/place.js';

// ── startup ─────────────────────────────────────────────────────────
setLimits({ games: Object.fromEntries(IDS.map(id => [id, G[id].max])) }); // levels are clamped to each game's range
app.storage = pickStorage();
const build = (document.querySelector('meta[name=zerde-build]') || {}).content || '';
app.version = !build || build.startsWith('__') ? 'dev' : build;
initFlags(location.search, app.storage);
initAnalytics({ storage: app.storage, version: app.version, debug: flag('debug') });
const loaded = load(app.storage);
app.S = loaded.S;
try { app.lastRaw = app.storage.getItem(KEY); } catch (e) { app.lastRaw = null; }
let saveWarned = false;
app.onSaveFail = () => { if (!saveWarned) { saveWarned = true; toast(t('saveFail'), 'warn'); track('save_fail', {}); } };
if (loaded.from === 'v1') { award(app.S); app.save(); } // badges for past achievements — without popups
setLang(app.S.prefs.lang);
setMuted(app.S.prefs.mute);
setTimeFactor(() => (app.S.prefs.calm && !inDuel() ? 1.6 : 1));

const views = Object.fromEntries(['home', 'play', 'stats', 'sci', 'set', 'lesson', 'pre', 'place'].map(v => [v, $('#' + v)]));
let view = 'home';

function show(v) {
  if (v !== 'play') stopRun();
  view = v;
  for (const k in views) views[k].hidden = k !== v;
  document.body.classList.toggle('playing', v === 'play');
  document.querySelectorAll('.tab').forEach(b => b.setAttribute('aria-current', String(b.dataset.view === v)));
  if (v === 'home') renderHome();
  if (v === 'stats') renderStats();
  if (v === 'sci') renderSci();
  if (v === 'set') renderSet();
  window.scrollTo(0, 0);
}

function renderTop() {
  const S = app.S, w = weekNow(S), goal = S.prefs.goal;
  $('#goalN').textContent = `${Math.min(w, goal)}/${goal}`;
  $('#goalPill').classList.toggle('met', w >= goal);
  $('#goalPill').title = t('weekGoal');
  $('#goalPill').setAttribute('aria-label', `${t('weekGoal')}: ${t('weekProg', { n: w, g: goal })}`);
  $('#xpN').textContent = state.xpTotal(S).toLocaleString(curLang() === 'en' ? 'en-US' : 'ru-RU');
  $('#langBtn').textContent = { ru: 'RU', en: 'EN' }[curLang()];
  document.body.classList.toggle('calm', !!S.prefs.calm);
  setMuted(S.prefs.mute);
}

// Start a game from anywhere: the default level is the saved one
function start(id, opt = {}) {
  const S = app.S;
  if (!S.onb.done) finishOnb('game');
  if (!opt.lv && !opt.fixLv && !opt.daily && !opt.duel) opt = { ...opt, lv: lvOf(S, id) || 1 };
  show('play');
  $('#pName').textContent = gameName(id);
  $('#pRule').textContent = gameRule(id);
  startGame(id, opt, S);
  const r = current();
  track('game_start', { game_id: id, level: r.lv, stage: tierOf(id, r.lv) + 1, mode: modeOf(r), lang: curLang() });
}

// Game mode for analytics (docs/tracking.md)
const modeOf = r => (r.daily ? 'daily' : r.duel ? 'duel' : r.lesson ? 'lesson' : r.placement ? 'placement' : r.queue ? 'training' : 'free');

function onFinish(sum) {
  app.reloadIfChanged(); // another tab may have saved progress while this game was running
  const S = app.S, goal = S.prefs.goal, weekBefore = weekNow(S);
  const out = applyFinish(S, sum);
  app.save(); renderTop();
  renderResult(sum, out);
  track('game_finish', { game_id: sum.id, level: sum.lv, level_start: sum.lv0, stage: tierOf(sum.id, sum.lv) + 1, mode: modeOf(sum), ok: sum.ok, n: sum.n, acc: sum.acc, score: sum.score, ms: sum.ms });
  if (out.trainedNow) track('training_done', {});
  if (weekBefore < goal && weekNow(S) >= goal) track('week_goal_met', { goal });
  if (out.kind === 'daily' && out.solved) track('puzzle_solved', { secs: out.puzzle });
  for (const b of out.badges) track('badge_earned', { badge: b });
}

function startTraining() {
  const ids = todayTrio();
  track('training_start', {});
  start(ids[0], { queue: { ids, i: 0 } });
}

function applyLang() {
  document.documentElement.lang = { ru: 'ru', en: 'en' }[curLang()];
  document.querySelectorAll('[data-t]').forEach(e => { e.textContent = t(e.dataset.t); });
  document.querySelectorAll('[data-t-label]').forEach(e => e.setAttribute('aria-label', t(e.dataset.tLabel)));
  $('#ver').textContent = t('versionLbl', { v: app.version });
  renderTop();
  if (['home', 'stats', 'sci', 'set'].includes(view)) show(view);
  else if (view === 'pre' && app.preId) openPre(app.preId);
  const r = current();
  if (r && !r.ended) { $('#pName').textContent = gameName(r.id); $('#pRule').textContent = gameRule(r.id); }
}

function changeLang(l) {
  setLang(l); setPref(app.S, 'lang', curLang()); app.save();
  track('lang_change', { lang: curLang() });
  applyLang();
if (app.memoryOnly) toast(t('noStorage'), 'warn');
}

Object.assign(app, {
  show, start, startTraining, refreshTop: renderTop,
  openPre: id => { app.preId = id; openPre(id); },
  openPlacement,
  reload: () => { show('home'); applyLang(); },
});

// A game that throws must not freeze the app: stop it, go home, keep progress
function onGameError(id) {
  track('game_error', { game_id: id });
  stopRun(); show('home'); toast(t('gameError'), 'warn');
}

initEngine(
  { play: views.play, stage: $('#stage'), msg: $('#pMsg'), bar: $('#pBar'), info: $('#pInfo'), lv: $('#pLv'), res: $('#res') },
  { finish: onFinish, error: onGameError, round: e => track('round_result', { game_id: e.id, level: e.lv, ok: e.ok, ms: e.ms }), calm: () => !!app.S.prefs.calm, levelLabel: (id, lv) => { const i = tierOf(id, lv); return t('tierLabel', { n: i + 1, name: tierName(i) }); } },
);
initSettings();
initHostDownloads();

// ── events ─────────────────────────────────────────────────────────
// Before any user action, adopt what another tab may have saved — so this tab never overwrites newer progress
for (const ev of ['click', 'submit', 'change']) document.addEventListener(ev, () => { if (app.reloadIfChanged()) { setLang(app.S.prefs.lang); renderTop(); } }, true);
// Another tab saved or deleted data
addEventListener('storage', e => {
  if (e.key !== null && e.key !== KEY) return;
  let raw = null;
  try { raw = app.storage.getItem(KEY); } catch (err) { return; }
  if (raw == null) {
    if (app.lastRaw == null) return;
    // deleted elsewhere: drop our copy too, or the next save would bring deleted data back
    const lang = curLang(); app.S = fresh(); app.S.prefs.lang = lang; app.lastRaw = null;
    toast(t('dataGone')); if (view !== 'play') show('home'); renderTop(); return;
  }
  if (app.reloadIfChanged()) { setLang(app.S.prefs.lang); applyLang(); }
});
document.addEventListener('click', e => {
  const b = e.target.closest('.seg button'); if (!b) return;
  const S = app.S, k = b.parentElement.dataset.seg, v = b.dataset.v;
  if (k === 'lang') { changeLang(v); return; }
  if (k === 'goal') setPref(S, 'goal', +v);
  if (k === 'calm') setPref(S, 'calm', v === '1');
  if (k === 'mute') setPref(S, 'mute', v === '1');
  app.save(); renderTop();
  b.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
  track('setting_change', { key: k, value: v });
  if (view === 'home' && $('#onb').hidden) renderHome(); // don't re-render during onboarding — keeps the user's ticks
});

$('#home').addEventListener('click', e => {
  if (onbClick(e)) return;
  const g = e.target.closest('.gc'); if (g) return app.openPre(g.dataset.id);
  const l = e.target.closest('.les'); if (l) return openLesson(l.dataset.course, +l.dataset.l);
  if (e.target.closest('#placeGo')) return openPlacement();
  if (e.target.closest('#placeLater')) { setPref(app.S, 'placeHide', true); app.save(); track('placement_later', {}); return renderHome(); }
  if (e.target.closest('#duelNew')) {
    const id = $('#duelSel').value, d = makeDuel(id, lvOf(app.S, id) || 1);
    track('duel_create', { game_id: id, level: d.lv }); start(d.id, { duel: d }); return;
  }
  if (e.target.closest('#duelGo')) {
    const d = findCode($('#duelIn').value);
    if (!d) { $('#duelErr').textContent = t('duelBad'); track('duel_code_bad', {}); return; }
    track('duel_accept', { game_id: d.id, level: d.lv }); start(d.id, { duel: d });
  }
});
$('#home').addEventListener('keydown', e => { if (e.target.id === 'duelIn' && e.key === 'Enter') $('#duelGo').click(); });
// Live hint while typing or pasting a duel code: which game and level it opens
$('#home').addEventListener('input', e => {
  if (e.target.id !== 'duelIn') return;
  const d = findCode(e.target.value);
  $('#duelHint').textContent = d ? t('duelFound', { c: d.code, g: gameName(d.id), lv: d.lv }) : '';
  $('#duelErr').textContent = '';
});
$('#trainBtn').onclick = startTraining;
$('#pzBtn').onclick = () => start('sudoku', { daily: true });
// Leaving a game that is under way takes a second tap (a stray tap must not throw away a game)
$('#quit').onclick = e => {
  const r = current(), btn = e.currentTarget;
  if (r && !r.ended && r.n > 0 && btn.dataset.armed !== '1') {
    btn.dataset.armed = '1'; btn.classList.add('armed');
    const m = $('#pMsg'); m.textContent = t('quitSure'); m.className = 'pmsg bad';
    setTimeout(() => { btn.dataset.armed = ''; btn.classList.remove('armed'); }, 3000);
    return;
  }
  btn.dataset.armed = ''; btn.classList.remove('armed');
  if (r) track('game_quit', { game_id: r.id, level: r.lv, n: r.n, mode: modeOf(r) });
  stopRun(); show('home');
};
$('#pLv').onclick = () => { const r = current(); if (r && !r.fixed && !r.placement) app.openPre(r.id); };
document.querySelectorAll('.tab').forEach(b => { b.onclick = () => show(b.dataset.view); });
$('#langBtn').onclick = () => changeLang(LANGS[(LANGS.indexOf(curLang()) + 1) % LANGS.length]);
$('#setBtn').onclick = () => show('set');
$('#goalPill').onclick = () => show('stats');

// ── debugging and tests (not part of the UI) ────────────────────────
// Only with ?flags=test or ?flags=debug: in normal use nothing exposes internal state or controls to page scripts
if (flag('test') || flag('debug')) window.__z = {
  G, COURSES, countSol, parseCode, state, version: app.version,
  get S() { return app.S; }, get run() { return current(); },
  start, openPre: id => app.openPre(id), show, finish: () => _debug.finish(),
  setLang: l => changeLang(l), weekNow: () => weekNow(app.S), xp: () => xpTotal(app.S), trio: () => todayTrio(),
  makeDuel: id => makeDuel(id, lvOf(app.S, id) || 1),
};

// After a republish the host reloads the page: come back to the same screen (games restart from their screen)
try {
  const hot = window.claude && window.claude.hot;
  if (hot) {
    hot.snapshot(() => ({ view: view === 'play' ? 'home' : view, preId: app.preId || null }));
    hot.ready(d => { if (d && d.view === 'pre' && d.preId && G[d.preId]) app.openPre(d.preId); else if (d && views[d.view] && d.view !== 'play') show(d.view); });
  }
} catch (e) { /* not inside the host */ }

addEventListener('error', () => track('js_error', { kind: 'error' }));
addEventListener('unhandledrejection', () => track('js_error', { kind: 'promise' }));

track('app_open', { from: loaded.from, lang: curLang(), standalone: !!(window.matchMedia && matchMedia('(display-mode: standalone)').matches) });
applyLang();
if (app.memoryOnly) toast(t('noStorage'), 'warn');
