// Game engine (team PL): rounds, timer, difficulty staircase, score, keyboard.
// Games get a context c (CONTRACT.md §2) and know nothing about the shell.
// Randomness as in v2: a duel uses one seed for the whole game; the daily puzzle re-seeds every round.
import { setRng, getRng, seeded, withRng } from '../shared/rng.js';
import { clamp, dayKey, daySeed, clock } from '../shared/util.js';
import { t } from '../shared/i18n.js';
import { tone, buzz } from '../shared/sound.js';
import { G } from './registry.js';
import { step, pointsFor, pauseAfter } from './stair.js';

let run = null, keyFn = null, el = null, hooks = { finish: () => {}, calm: () => false, levelLabel: null };

export function initEngine(elements, h) {
  el = elements; hooks = { ...hooks, ...h };
  document.addEventListener('keydown', e => {
    if (run && !run.ended && keyFn && !e.metaKey && !e.ctrlKey && !e.altKey && !/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && keyFn(e)) e.preventDefault();
  });
}
export const current = () => run;
export const inDuel = () => !!(run && run.duel);

const msg = (s, cls = '') => { el.msg.textContent = s || ''; el.msg.className = 'pmsg ' + cls; };

export function stopRun() {
  if (!run) return;
  run.ended = true;
  run.rt.forEach(x => { clearTimeout(x); clearInterval(x); });
  run.timers.forEach(x => clearInterval(x));
  if (run.rsave) { setRng(run.rsave); run.rsave = null; }
  keyFn = null; run = null;
}

// opt: {lv, fixLv, rounds, daily, duel, lesson, queue, placement, up, noTimer}
export function startGame(id, opt = {}, S) {
  const g = G[id]; stopRun();
  const daily = !!opt.daily, duel = opt.duel || null, lesson = opt.lesson || 0, course = opt.course || null, placement = opt.placement || null;
  const fixed = daily || !!duel || !!lesson;
  const lv = daily ? g.dailyLv : duel ? clamp(duel.lv, 1, g.max) : opt.fixLv ? opt.fixLv : clamp(opt.lv || 1, 1, g.max);
  const auto = !fixed && (placement ? true : S.prefs.auto[id] !== false);
  const calm = hooks.calm();
  const calmT = !!g.time && calm && !duel && !daily;
  const untimed = calmT || !!opt.noTimer;
  run = {
    id, g, lv, lv0: lv, ok: 0, n: 0, st: 0, score: 0, acc: 0, timers: new Set(), rt: new Set(), tok: 0, ended: false,
    daily, duel, lesson, course, placement, fixed, auto, up: opt.up ?? g.up ?? 2, queue: opt.queue || null, t0: performance.now(),
    rounds: daily ? 1 : opt.rounds || (calmT ? 15 : g.rounds), end: (g.time && !daily && !untimed) ? performance.now() + g.time * 1000 : 0,
  };
  if (g.reset) g.reset();
  if (duel) { run.rsave = getRng(); setRng(seeded(duel.seed * 7919 + lv)); }
  el.play.style.setProperty('--c', `var(--${g.cat})`);
  el.res.hidden = true; el.stage.hidden = false;
  hooks.started && hooks.started(run);
  if (run.end || daily) {
    const r = run, x = setInterval(() => { if (r.ended) { clearInterval(x); return; } hud(); if (r.end && performance.now() >= r.end) finish(); }, 200);
    run.timers.add(x);
  }
  next();
  return run;
}

function next() {
  if (!run || run.ended) return;
  if (run.end ? performance.now() >= run.end : run.n >= run.rounds) return finish();
  run.rt.forEach(x => { clearTimeout(x); clearInterval(x); }); run.rt = new Set();
  const tok = ++run.tok; keyFn = null; run.rs = performance.now();
  el.stage.innerHTML = ''; el.stage.className = 'stage'; msg(''); hud();
  const c = ctx(tok);
  guard(() => { if (run.daily) withRng(seeded(daySeed(dayKey())), () => run.g.play(c, run.lv)); else run.g.play(c, run.lv); });
}

// Run game code; an exception ends the game through hooks.error instead of leaving a frozen screen
function guard(f) {
  try { f(); } catch (err) {
    const id = run ? run.id : null;
    if (typeof console !== 'undefined') console.error('[zerde] game error', id, err);
    if (hooks.error) hooks.error(id, err); else stopRun();
  }
}

function ctx(tok) {
  const r = run, live = () => run === r && !r.ended && r.tok === tok;
  return {
    live, daily: r.daily, lesson: r.lesson, msg, stage: el.stage,
    after: (ms, f) => { const x = setTimeout(() => { r.rt.delete(x); if (live()) guard(f); }, ms); r.rt.add(x); return x; },
    every: (ms, f) => { const x = setInterval(() => { if (live()) guard(f); else clearInterval(x); }, ms); r.rt.add(x); return x; },
    key: f => { keyFn = f; },
    done: (ok, o = {}) => { if (!live()) return; r.tok++; result(ok, o); },
  };
}

function result(ok, o) {
  const r = run, g = r.g; keyFn = null; r.n++; r.acc += o.acc ?? (ok ? 1 : 0);
  if (ok) { r.ok++; r.score += pointsFor(r.lv); }
  if (hooks.round) hooks.round({ id: r.id, lv: r.lv, ok, ms: Math.round(performance.now() - r.rs) });
  const s = step({ lv: r.lv, streak: r.st }, ok, { up: r.up, max: g.max, auto: r.auto });
  r.lv = s.lv; r.st = s.streak;
  tone(ok); buzz(ok);
  el.stage.classList.remove('good', 'bad'); void el.stage.offsetWidth; el.stage.classList.add(ok ? 'good' : 'bad');
  if (o.show) msg(o.show, ok ? 'ok' : 'bad'); else if (!o.quiet) msg(ok ? t('correct') : t('wrong'), ok ? 'ok' : 'bad'); else msg('');
  hud();
  const tok = r.tok;
  setTimeout(() => { if (run === r && !r.ended && r.tok === tok) next(); }, pauseAfter(o, g, hooks.calm() && !r.duel));
}

export function hud() {
  if (!run) return;
  const r = run; let p, info;
  if (r.end) { const left = Math.max(0, (r.end - performance.now()) / 1000); p = 1 - left / r.g.time; info = t('timeLeft', { s: Math.ceil(left) }); }
  else if (r.daily) { p = 0; info = clock(performance.now() - r.t0); }
  else { p = r.n / r.rounds; info = t('round', { i: Math.min(r.n + 1, r.rounds), n: r.rounds }); }
  el.bar.style.width = (p * 100) + '%';
  el.info.textContent = `${info} · ${t('score')} ${r.score}`;
  const fixedLbl = r.daily ? t('puzzleTitle') : r.duel ? r.duel.code : r.lesson ? t('lesson', { n: r.lesson }) : r.placement ? t('placeStep', { i: r.placement.i + 1 }) : null;
  el.lv.textContent = fixedLbl || `${t('level')} ${r.lv}`;
  el.lv.disabled = r.fixed || !!r.placement;
  el.lv.title = el.lv.disabled ? '' : (hooks.levelLabel ? hooks.levelLabel(r.id, r.lv) + ' · ' : '') + t('lvChange');
}

function finish() {
  if (!run || run.ended) return;
  const r = run; r.ended = true;
  r.rt.forEach(x => { clearTimeout(x); clearInterval(x); }); r.timers.forEach(x => clearInterval(x)); keyFn = null;
  if (r.rsave) { setRng(r.rsave); r.rsave = null; }
  const ms = Math.round(performance.now() - r.t0);
  const sum = {
    id: r.id, lv0: r.lv0, lv: r.lv, score: r.score, ok: r.ok, n: r.n, acc: r.n ? Math.round(r.acc / r.n * 100) : 0,
    ms, daily: r.daily, duel: r.duel, lesson: r.lesson, course: r.course, placement: r.placement, queue: r.queue, auto: r.auto, fixed: r.fixed,
  };
  el.stage.hidden = true; msg(''); el.bar.style.width = '100%';
  hooks.finish(sum);
}

// For tests and debugging
export const _debug = { finish: () => finish(), get run() { return run; } };
