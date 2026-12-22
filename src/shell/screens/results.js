// Result screen (teams AC and RT, task AC-5): score, accuracy, level, "what improved", new tier, badges.
import { app } from '../ctx.js';
import { $, esc, clock, dec } from '../../shared/util.js';
import { t, gameName, tierName, dirName, C } from '../../shared/i18n.js';
import { weekNow } from '../week.js';
import { deltas } from '../progress.js';
import { toast, copyText } from '../ui.js';
import { openLesson, startLesson } from './lesson.js';
import { PLAN, taskOptions } from '../placement.js';
import { flag } from '../flags.js';
import { duelBoard } from '../account/online.js';
import { dirTier } from './home.js';

const r3 = (sum) => `<div class="r3"><div><b>${sum.score}</b><span>${esc(t('score'))}</span></div><div><b>${sum.acc}%</b><span>${esc(t('accuracy'))}</span></div><div><b>${sum.auto ? sum.lv0 + ' → ' + sum.lv : sum.lv}</b><span>${esc(t('levelCh'))}</span></div></div>`;

function deltaBlock(out, sum) {
  const ds = deltas(out.prev, sum);
  if (!ds) return `<p class="vs first">${esc(t('firstTime'))}</p>`;
  const num = (v, key) => (key === 'dSpeed' ? dec(v) : String(v)) + (key === 'dAcc' ? '%' : '');
  const cell = x => {
    const cls = x.d > 0 ? 'up' : x.d < 0 ? 'down' : 'same';
    const raw = x.key === 'dSpeed' ? Math.round((x.to - x.from) * 10) / 10 : x.to - x.from;
    const shown = raw === 0 ? '=' : (raw > 0 ? '+' : '−') + num(Math.abs(raw), x.key);
    return `<li class="${cls}"><span>${esc(t(x.key))}</span><b>${shown}</b><small>${num(x.from, x.key)} → ${num(x.to, x.key)}</small></li>`;
  };
  return `<div class="vs"><p class="sub">${esc(t('vsLast'))}</p><ul>${ds.map(cell).join('')}</ul></div>`;
}

export function renderResult(sum, out) {
  const S = app.S, res = $('#res');
  let head = '', body = '', btns = '';
  if (out.kind === 'daily') {
    head = out.solved ? t('puzzleDone') : t('puzzleFail');
    if (out.puzzle != null) {
      const d = out.day.split('-').reverse().join('.');
      body = `<p>${esc(t('solved', { t: clock(out.puzzle * 1000) }))}</p><div class="share" id="shareTxt">${esc(t('shareLine', { d, t: clock(out.puzzle * 1000) }))}</div>`;
      btns = `<button class="big" id="copyBtn">${esc(t('copy'))}</button>`;
    }
    btns += `<button class="ghost" id="toMenu">${esc(t('menu'))}</button>`;
  } else if (out.kind === 'duel') {
    const cd = sum.duel.code;
    head = t('duelLbl', { c: cd });
    body = r3(sum) + `<div class="share" id="shareTxt">${esc(t('duelShare', { c: cd, g: gameName(sum.id), s: sum.score, p: sum.acc }))}</div>` + (out.duelPrev != null ? `<p>${esc(t('duelBest', { s: out.duelBest }))}</p>` : '');
    if (flag('board')) body += `<div class="board" id="board" aria-live="polite"></div>`;
    btns = `<button class="big" id="copyBtn">${esc(t('copy'))}</button><button class="ghost" id="againBtn">${esc(t('again'))}</button><button class="ghost" id="toMenu">${esc(t('menu'))}</button>`;
  } else if (out.kind === 'lesson') {
    head = out.pass ? t('lessonOk') : t('lessonMore'); body = r3(sum);
    btns = (out.pass ? '' : `<button class="big" id="againBtn">${esc(t('again'))}</button>`) + `<button class="${out.pass ? 'big' : 'ghost'}" id="toLesson">${esc(C(`courses.${sum.course || 'loci'}.title`))}</button><button class="ghost" id="toMenu">${esc(t('menu'))}</button>`;
  } else {
    head = out.kind === 'placement' ? t('placeStep', { i: sum.placement.i + 1 }) : t(out.head);
    body = r3(sum);
    if (out.tierTo > out.tierFrom) body += `<p class="tierup">${esc(t('tierUp', { name: `${out.tierTo + 1} · ${tierName(out.tierTo)}` }))}</p>`;
    if (out.kind !== 'placement') body += deltaBlock(out, sum);
    body += `<p>${esc(t('xpGain', { n: out.xp }))}</p>`;
    if (out.kind === 'placement') {
      const i = sum.placement.i, p = out.place, ti = dirTier(S, p.dir); // same number the home screen shows
      body += `<p class="placeres">${esc(dirName(p.dir))}: ${esc(t('tierLabel', { n: ti + 1, name: tierName(ti) }))}</p>`;
      if (i < PLAN.length - 1) btns = `<button class="big" id="placeNextBtn">${esc(t('placeNext'))}</button><button class="ghost" id="toMenu">${esc(t('placeSkip'))}</button>`;
      else btns = `<button class="big" id="placeSumBtn">${esc(t('placeSummary'))}</button>`;
    } else {
      if (sum.queue) {
        const q = sum.queue;
        if (q.i < q.ids.length - 1) btns = `<button class="big" id="nextBtn">${esc(t('nextG', { g: gameName(q.ids[q.i + 1]) }))}</button>`;
        else body += `<p>${esc(t('trainDone'))} · ${esc(t('weekProg', { n: weekNow(S), g: S.prefs.goal }))}</p>`;
      }
      if (!btns) btns = `<button class="big" id="againBtn">${esc(t('again'))}</button>`;
      btns += `<button class="ghost" id="lvBtn">${esc(t('lvChange'))}</button><button class="ghost" id="toMenu">${esc(t('menu'))}</button>`;
    }
  }
  res.innerHTML = `<h2>${esc(head)}</h2>${body}<div class="rbtns">${btns}</div>`;
  res.hidden = false;

  const on = (sel, f) => { const b = res.querySelector(sel); if (b) b.onclick = f; };
  const q = sum.queue, id = sum.id, duel = sum.duel, les = sum.lesson, course = sum.course || 'loci';
  on('#toMenu', () => app.show('home'));
  on('#toLesson', () => openLesson(course, les));
  on('#againBtn', () => (duel ? app.start(id, { duel }) : les ? startLesson(course, les) : app.start(id, { lv: S.lv[id] ? S.lv[id].v : 1 })));
  on('#lvBtn', () => app.openPre(id));
  on('#nextBtn', () => app.start(q.ids[q.i + 1], { queue: { ids: q.ids, i: q.i + 1 } }));
  on('#placeNextBtn', () => { const n = sum.placement.i + 1; app.start(PLAN[n].id, taskOptions(n)); });
  on('#placeSumBtn', () => app.openPlacement(true));
  on('#copyBtn', async e => { const b = e.currentTarget, ok = await copyText($('#shareTxt').textContent); b.textContent = ok ? t('copied') : t('copied') + '?'; });
  // one toast even when several badges arrive at once (a stack would cover the screen on small phones)
  if (out.badges.length) toast(t('badgeNew', { b: out.badges.map(b => C(`badges.${b}.name`)).join(', ') }), 'badge');
  if (duel && flag('board')) duelBoard(sum, $('#board'));
  const first = res.querySelector('button'); if (first) first.focus({ preventScroll: true });
}
