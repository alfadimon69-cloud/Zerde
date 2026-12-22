// Game sandbox (team PL, task PL-4): run one game without the app — level, language, mode, calm mode, seed.
// URL: sandbox.html?game=digits&lv=5&lang=en&mode=duel&seed=4821&calm=1&rounds=3
// Uses a throwaway in-memory state: never reads or writes the user's progress.
import { $, esc, clamp } from '../shared/util.js';
import { t, setLang, curLang, LANGS, gameName, gameRule, tierName, tierText } from '../shared/i18n.js';
import { setTimeFactor } from '../shared/timing.js';
import { G, IDS, ABBR, tierOf } from '../shell/registry.js';
import { fresh } from '../shell/state.js';
import { initEngine, startGame, stopRun, current, inDuel } from '../shell/engine.js';
import { courseById } from '../courses/index.js';

const q = new URLSearchParams(location.search);
const opt = {
  game: G[q.get('game')] ? q.get('game') : 'digits',
  lv: Math.min(99, Math.max(1, Math.round(+q.get('lv')) || 1)),
  lang: LANGS.includes(q.get('lang')) ? q.get('lang') : 'ru',
  mode: ['free', 'fixed', 'duel', 'daily', 'lesson'].includes(q.get('mode')) ? q.get('mode') : 'free',
  seed: Math.min(9999, Math.max(1000, Math.round(+q.get('seed')) || 4821)),
  calm: q.get('calm') === '1',
  rounds: Math.min(50, Math.max(0, Math.round(+q.get('rounds')) || 0)),
};
const S = fresh('dsandbox0');
const log = (name, data) => { const el = $('#log'); el.textContent = `${new Date().toLocaleTimeString()} ${name} ${JSON.stringify(data)}\n` + el.textContent; };

function bar() {
  const sel = (id, list, cur) => `<select id="${id}">${list.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(cur) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  $('#bar').innerHTML = `<label>Игра ${sel('sGame', IDS.map(id => [id, `${id} · ${gameName(id)}`]), opt.game)}</label>
    <label>Уровень <input id="sLv" type="number" min="1" max="${G[opt.game].max}" value="${opt.lv}"></label>
    <label>Язык ${sel('sLang', LANGS.map(l => [l, l.toUpperCase()]), opt.lang)}</label>
    <label>Режим ${sel('sMode', [['free', 'свободный (лестница)'], ['fixed', 'фиксированный уровень'], ['duel', 'дуэль (зерно)'], ['daily', 'задача дня'], ['lesson', 'урок курса']], opt.mode)}</label>
    <label>Зерно <input id="sSeed" type="number" min="1000" max="9999" value="${opt.seed}"></label>
    <label>Раунды <input id="sRounds" type="number" min="0" max="50" value="${opt.rounds}"></label>
    <label class="tog"><input type="checkbox" id="sCalm" ${opt.calm ? 'checked' : ''}><span><b>Спокойный режим</b></span></label>
    <button class="big" id="sGo">Запустить</button>`;
  $('#sGo').onclick = () => {
    const n = (v, lo, hi, d) => Math.min(hi, Math.max(lo, Math.round(+v) || d));
    Object.assign(opt, { game: G[$('#sGame').value] ? $('#sGame').value : 'digits', lv: n($('#sLv').value, 1, 99, 1), lang: LANGS.includes($('#sLang').value) ? $('#sLang').value : 'ru', mode: $('#sMode').value, seed: n($('#sSeed').value, 1000, 9999, 4821), rounds: n($('#sRounds').value, 0, 50, 0), calm: $('#sCalm').checked });
    history.replaceState(null, '', '?' + new URLSearchParams({ game: opt.game, lv: opt.lv, lang: opt.lang, mode: opt.mode, seed: opt.seed, calm: opt.calm ? 1 : 0, rounds: opt.rounds }));
    run();
  };
}

function run() {
  stopRun(); setLang(opt.lang); document.documentElement.lang = { ru: 'ru', en: 'en' }[curLang()];
  S.prefs.calm = opt.calm; document.body.classList.toggle('calm', opt.calm);
  const g = G[opt.game], lv = clamp(opt.lv, 1, g.max), o = { lv };
  if (opt.rounds) o.rounds = opt.rounds;
  if (opt.mode === 'fixed') S.prefs.auto[opt.game] = false; else delete S.prefs.auto[opt.game];
  if (opt.mode === 'duel') o.duel = { id: opt.game, lv, seed: opt.seed, code: `${ABBR[opt.game] || 'XX'}${lv}-${opt.seed}` };
  if (opt.mode === 'daily') o.daily = true;
  if (opt.mode === 'lesson') { const c = courseById('loci'), n = Math.max(1, c.lessons.findIndex(l => l.game === opt.game) + 1); Object.assign(o, { course: 'loci', lesson: n, fixLv: lv }); }
  $('#pName').textContent = gameName(opt.game); $('#pRule').textContent = gameRule(opt.game);
  const ti = tierOf(opt.game, lv);
  $('#sbxInfo').textContent = `${t('tierLabel', { n: ti + 1, name: tierName(ti) })}: ${tierText(opt.game, ti)}`;
  bar();
  startGame(opt.game, o, S);
  log('start', { game: opt.game, lv: current().lv, mode: opt.mode, lang: opt.lang, calm: opt.calm, rounds: current().rounds, timed: !!current().end });
}

setTimeFactor(() => (S.prefs.calm && !inDuel() ? 1.6 : 1));
initEngine(
  { play: $('#play'), stage: $('#stage'), msg: $('#pMsg'), bar: $('#pBar'), info: $('#pInfo'), lv: $('#pLv'), res: $('#res') },
  {
    calm: () => S.prefs.calm,
    round: e => log('round', e),
    finish: sum => {
      log('finish', { lv0: sum.lv0, lv: sum.lv, ok: sum.ok, n: sum.n, acc: sum.acc, score: sum.score, ms: sum.ms });
      $('#res').innerHTML = `<h2>${sum.ok} / ${sum.n} · ${sum.acc}%</h2><p>${esc(t('levelCh'))}: ${sum.lv0} → ${sum.lv} · ${esc(t('score'))} ${sum.score}</p><div class="rbtns"><button class="big" id="again">${esc(t('again'))}</button></div>`;
      $('#res').hidden = false; $('#again').onclick = run;
    },
  },
);
window.__sandbox = { run, opt, get run_() { return current(); } };
run();
