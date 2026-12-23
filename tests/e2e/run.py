#!/usr/bin/env python3
"""Сквозные тесты «Зерде» в настоящем браузере (команда QA).
Запуск: python3 tests/e2e/run.py [имя_теста ...]   (сначала node tools/build.mjs)
Нужны: Python Playwright и Chrome (CHROME=/путь, по умолчанию /usr/bin/google-chrome).
"""
import json, os, re, subprocess, sys, time, traceback, socket
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
DIST = ROOT / 'dist'
APP = (DIST / 'zerde.html').as_uri()
LEGACY_FILE = ROOT / 'tests/fixtures/legacy-v2.html'
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome') or None  # empty → Playwright's own Chromium (CI)
OUT = ROOT / 'tests/e2e/out'
OUT.mkdir(exist_ok=True)

GAMES = 'corsi digits pairs changed nback chain speed make pct schulte stroop gonogo seq sudoku cmp anag ufov sw loci'.split()

def free_port():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p

def fixed_date(ms):
    return """(() => { const T = %d, _D = Date;
      class D extends _D { constructor(...a) { if (!a.length) super(T); else super(...a); } static now() { return T; } }
      window.Date = D; })();""" % ms

class Ctx:
    def __init__(self, pw):
        self.b = pw.chromium.launch(executable_path=CHROME, args=['--no-sandbox']) if CHROME else pw.chromium.launch()
        self.errors = []
        port = free_port()
        self.srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(port), '--bind', '127.0.0.1', '--directory', str(ROOT)],
                                    stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        self.http = f'http://127.0.0.1:{port}'
        for _ in range(50):
            try: socket.create_connection(('127.0.0.1', port), timeout=.1).close(); break
            except OSError: time.sleep(.1)

    def page(self, url=APP, w=390, h=844, ctx=None, init=None, wait=250):
        c = ctx or self.b.new_context(viewport={'width': w, 'height': h}, accept_downloads=True)
        c.route(re.compile(r'https://fonts\.(googleapis|gstatic)\.com/.*'), lambda r: r.abort())
        pg = c.new_page()
        # the debug hook window.__z is off in production; tests switch it on with the "test" flag
        pg.add_init_script("try { const f = JSON.parse(localStorage.getItem('zerde-flags') || '[]'); if (!f.includes('test')) localStorage.setItem('zerde-flags', JSON.stringify([...f, 'test'])) } catch (e) {}")
        if init: pg.add_init_script(init)
        pg.on('pageerror', lambda e: self.errors.append(f'{url}: {e}'))
        pg.on('console', lambda m: self.errors.append(f'{url}: console.{m.type}: {m.text}') if m.type == 'error' and 'net::ERR' not in m.text and 'Failed to load resource' not in m.text else None)
        pg.goto(url); pg.wait_for_timeout(wait)
        return pg

    def close(self):
        self.srv.terminate(); self.b.close()

def done_onb(pg):
    pg.evaluate("() => { const S = __z.S; S.onb = {done: true, at: 1}; }")

# ───────────────────────── тесты ─────────────────────────

def test_equivalence_games(x):
    """Все 19 игр строят тот же DOM, что версия 2, на одинаковом зерне (3 уровня × 3 зерна)."""
    leg = x.page(LEGACY_FILE.as_uri()); new = x.page()
    js = """([id, lv, seed]) => { const z = window.__z; z.start(id, {duel: {id, lv, seed, code: 'XX' + lv + '-' + seed}});
      const s = document.querySelector('#stage').innerHTML; return s.replace(/\\d+\\.\\d \\/ /g, 'T / '); }"""
    n = 0
    for gid in GAMES:
        mx = new.evaluate(f"__z.G['{gid}'].max")
        for lv in sorted({1, (mx + 1) // 2, mx}):
            for seed in (1234, 5678, 9001):
                a = leg.evaluate(js, [gid, lv, seed]); b = new.evaluate(js, [gid, lv, seed])
                assert a == b, f'{gid} ур.{lv} зерно {seed}: DOM отличается\nv2:  {a[:300]}\nnew: {b[:300]}'
                n += 1
        leg.click('#quit'); new.click('#quit')
    return f'{n} сравнений'

def test_equivalence_daily(x):
    """Тренировка дня и задача дня совпадают с версией 2 на 40 датах."""
    base = int(time.mktime((2026, 12, 1, 12, 0, 0, 0, 0, -1)) * 1000)
    names = {}
    for k in range(40):
        ms = base + k * 86400000 * 3
        leg = x.page(LEGACY_FILE.as_uri(), init=fixed_date(ms), wait=150)
        new = x.page(init=fixed_date(ms), wait=150)
        a = leg.eval_on_selector_all('#trio .tri b', 'els => els.map(e => e.textContent)')
        b = new.eval_on_selector_all('#trio .tri b', 'els => els.map(e => e.textContent)')
        assert a == b and len(a) == 3, f'тренировка дня {ms}: {a} != {b}'
        if k % 8 == 0:
            js = "() => { __z.start('sudoku', {daily: true}); return document.querySelector('#stage').innerHTML }"
            assert leg.evaluate(js) == new.evaluate(js), f'задача дня отличается на {ms}'
        names[tuple(a)] = 1
        leg.context.close(); new.context.close()
    return f'40 дат, {len(names)} разных наборов'

def test_migration(x):
    """Прогресс версии 2 (zerde-v1) переезжает в v2 на том же адресе, ключ v1 сохраняется."""
    c = x.b.new_context(viewport={'width': 390, 'height': 844})
    leg = x.page(f'{x.http}/tests/fixtures/legacy-v2.html', ctx=c)
    leg.evaluate("""() => { const S = __z.S; S.onb = true; S.lang = 'kz'; S.goal = 2; S.xp = 777; S.lv.digits = 9; S.plays.digits = 4; S.best.digits = 300;
        S.first.digits = 2; S.course[1] = 1; S.duel['QS6-4821'] = 120; S.sess['2026-12-21'] = 3; S.days['2026-12-21'] = 777; S.auto.speed = false;
        localStorage.setItem('zerde-v1', JSON.stringify(S)); }""")
    new = c.new_page(); new.goto(f'{x.http}/dist/zerde.html?flags=test'); new.wait_for_timeout(300)
    s = new.evaluate("""() => ({ xp: __z.xp(), lv: __z.state.lvOf(__z.S, 'digits'), plays: __z.state.playsN(__z.S, 'digits'), best: __z.S.best.digits,
        lang: document.documentElement.lang, goal: __z.S.prefs.goal, onb: __z.S.onb.done, course: __z.S.course, duel: __z.S.duel, auto: __z.S.prefs.auto,
        v1: !!localStorage.getItem('zerde-v1'), v2: JSON.parse(localStorage.getItem('zerde-v2')).v, badges: Object.keys(__z.S.badges),
        onbHidden: document.querySelector('#onb').hidden, toasts: document.querySelectorAll('.toast').length })""")
    assert s['xp'] == 777 and s['lv'] == 9 and s['plays'] == 4 and s['best'] == 300, s
    assert s['lang'] == 'ru' and s['goal'] == 2 and s['onb'] and s['onbHidden'], s
    assert s['course'] == {'loci.1': 1} and s['duel'] == {'QS6-4821': 120} and s['auto'] == {'speed': False}, s
    assert s['v1'] and s['v2'] == 2, s
    assert 'first' in s['badges'] and s['toasts'] == 0, 'значки за прошлое — без всплывающих уведомлений'
    c.close()
    return 'xp, уровни, язык, курс, дуэли, настройки перенесены'

def test_all_games_smoke(x):
    """19 игр × 2 языка × 3 уровня: запускаются без ошибок, не вылезают за 360 px, завершаются результатом."""
    pg = x.page(w=360, h=760); done_onb(pg); n = 0
    for lang in ('ru', 'en'):
        pg.evaluate(f"__z.setLang('{lang}')")
        for gid in GAMES:
            g = pg.evaluate(f"(() => {{ const g = __z.G['{gid}']; return {{max: g.max, t: g.tiers}} }})()")
            for lv in sorted({1, g['t'][3], g['max']}):
                pg.evaluate(f"__z.start('{gid}', {{lv: {lv}}})"); pg.wait_for_timeout(120)
                info = pg.evaluate("""() => ({ html: document.querySelector('#stage').innerHTML.length, sw: document.documentElement.scrollWidth,
                    raw: /\\b(undefined|NaN)\\b/.test(document.querySelector('#play').innerText) })""")
                assert info['html'] > 20, f'{gid} {lang} ур.{lv}: пустая сцена'
                assert info['sw'] <= 360, f'{gid} {lang} ур.{lv}: ширина {info["sw"]} > 360'
                assert not info['raw'], f'{gid} {lang} ур.{lv}: undefined/NaN в тексте'
                pg.evaluate('__z.finish()'); pg.wait_for_timeout(30)
                assert pg.is_visible('#res'), f'{gid}: нет результата'
                n += 1
    pg.click('#toMenu')
    return f'{n} запусков'

HOOK = r"""() => { const G = window.__z.G; window.__last = {};
  for (const id of ['speed','pct','seq','make','sudoku','chain','cmp']) { const g = G[id], orig = g.gen;
    if (g.__hooked) continue; g.__hooked = true;
    g.gen = function (...a) { const q = orig.apply(this, a); window.__last[id] = q; return q } } }"""

def solve(pg, gid):
    if gid in ('speed', 'chain'):
        for ch in pg.evaluate(f"String(window.__last.{gid}.ans)"): pg.keyboard.press(ch)
        if gid == 'chain': pg.keyboard.press('Enter')
    elif gid in ('pct', 'seq'):
        pg.locator('#stage .choice').nth(pg.evaluate(f"window.__last.{gid}.ans")).click()
    elif gid == 'cmp':
        pg.keyboard.press('ArrowLeft' if pg.evaluate("window.__last.cmp.left") else 'ArrowRight')
    elif gid == 'sudoku':
        pg.evaluate("""() => { const q = window.__last.sudoku, bs = [...document.querySelectorAll('.sdk button')], pad = [...document.querySelectorAll('.npad button')];
          q.puz.forEach((r, ri) => r.forEach((v, ci) => { if (!v) { bs[ri * q.n + ci].click(); pad[q.sol[ri][ci] - 1].click() } })) }""")
    elif gid == 'make':
        pg.evaluate("""() => { const q = window.__last.make;
          for (const s of q.steps) { const m = s.match(/^(\\d+) (.) (\\d+) = (\\d+)$/);
            const tiles = () => [...document.querySelectorAll('#stage .tile')];
            const ta = tiles().find(b => b.textContent === m[1] && b.classList.contains('sel')) || tiles().find(b => b.textContent === m[1]); if (!ta.classList.contains('sel')) ta.click();
            [...document.querySelectorAll('.opb')].find(b => b.dataset.o === m[2]).click();
            const tb = tiles().find(b => b.textContent === m[3] && !b.classList.contains('sel')) || tiles().filter(b => b.textContent === m[3])[1]; tb.click(); } }""")

def test_perfect_play(x):
    """Безошибочная игра: все ответы засчитаны, уровень растёт по лестнице, результат сохранён."""
    pg = x.page(); done_onb(pg); pg.evaluate(HOOK); out = []
    for gid, rounds in [('speed', 8), ('pct', 6), ('seq', 6), ('cmp', 8), ('make', 5), ('sudoku', 2), ('chain', 3)]:
        pg.evaluate(f"__z.start('{gid}', {{lv: 1}})")
        for r in range(rounds):
            pg.wait_for_timeout(150)
            if pg.is_visible('#res'): break
            if gid == 'chain':
                pg.wait_for_function("document.querySelector('#stage .key')", timeout=15000)
            solve(pg, gid); pg.wait_for_timeout(1100 if gid != 'chain' else 1700)
        st = pg.evaluate("({ok: __z.run.ok, n: __z.run.n, lv: __z.run.lv, lv0: __z.run.lv0})")
        assert st['n'] > 0 and st['ok'] == st['n'], f'{gid}: {st}'
        assert st['lv'] > st['lv0'], f'{gid}: уровень не вырос {st}'
        pg.evaluate('__z.finish()') if not pg.is_visible('#res') else None
        pg.wait_for_timeout(100)
        assert pg.evaluate(f"__z.state.lvOf(__z.S, '{gid}')") == st['lv']
        out.append(f"{gid} {st['ok']}/{st['n']} ур.{st['lv0']}→{st['lv']}")
        pg.click('#toMenu')
    return '; '.join(out)

def test_onboarding_fast(x):
    """Онбординг: 3 шага, первая игра за 3 нажатия; событие app_open → game_start записано."""
    pg = x.page(); t0 = time.time()
    assert pg.is_visible('#onb') and 'из 3' in pg.inner_text('#onb .onbstep')
    assert pg.locator('.seg[data-seg=lang] button').count() == 2, 'только русский и английский'
    pg.click('.seg[data-seg=lang] button[data-v=en]'); assert pg.evaluate('document.documentElement.lang') == 'en'
    assert '1' in pg.inner_text('#onb .onbstep')
    pg.click('.seg[data-seg=lang] button[data-v=ru]')
    pg.click('#onbNext'); pg.click('.seg[data-seg=goal] button[data-v="2"]'); pg.check('#onbCalm'); pg.click('#onbNext')
    pg.click('#onbGo'); pg.wait_for_timeout(200)
    secs = time.time() - t0
    assert pg.is_visible('#play') and pg.is_visible('#stage'), 'игра не началась'
    s = pg.evaluate("({goal: __z.S.prefs.goal, calm: __z.S.prefs.calm, onb: __z.S.onb.done, q: !!__z.run.queue, calmBody: document.body.classList.contains('calm')})")
    assert s == {'goal': 2, 'calm': True, 'onb': True, 'q': True, 'calmBody': True}, s
    ev = pg.evaluate("JSON.parse(localStorage.getItem('zerde-events')).map(e => e.name)")
    assert ev.index('app_open') < ev.index('onboarding_step') < ev.index('onboarding_done') < ev.index('game_start'), ev
    gs = pg.evaluate("JSON.parse(localStorage.getItem('zerde-events')).find(e => e.name === 'game_start').p")
    assert set(gs) == {'game_id', 'level', 'stage', 'mode', 'lang'} and gs['mode'] == 'training', gs
    pg.click('#quit'); assert not pg.is_visible('#onb'), 'онбординг не должен вернуться'
    return f'до первой игры {secs:.1f} с (автоматически), 5 нажатий с выбором цели и режима'

def test_placement(x):
    """Стартовый тест: 4 задания по направлениям → ступени и стартовые уровни несыгранных игр."""
    pg = x.page(); done_onb(pg); pg.evaluate("__z.show('home')")
    assert pg.is_visible('#placeGo'); pg.click('#placeGo')
    assert pg.locator('#place .plan li').count() == 4
    pg.click('#plGo'); pg.wait_for_timeout(200)
    ids = []
    for i in range(4):
        r = pg.evaluate("({id: __z.run.id, up: __z.run.up, end: __z.run.end, rounds: __z.run.rounds, lv: __z.run.lv})")
        assert r['up'] == 1 and r['end'] == 0, f'задание {i}: {r}'
        ids.append(r['id'])
        pg.evaluate(f"__z.run.lv = {[9, 13, 11, 10][i]}")  # имитация результата лестницы
        pg.evaluate('__z.finish()'); pg.wait_for_timeout(100)
        assert pg.is_visible('.placeres')
        pg.click('#placeNextBtn' if i < 3 else '#placeSumBtn'); pg.wait_for_timeout(150)
    assert ids == ['seq', 'speed', 'digits', 'sw'], ids
    assert pg.locator('#place .plan.done li').count() == 4
    s = pg.evaluate("""() => ({ place: Object.fromEntries(Object.entries(__z.S.place).map(([k, v]) => [k, v.tier])),
        sudoku: __z.state.lvOf(__z.S, 'sudoku'), chain: __z.state.lvOf(__z.S, 'chain'), corsi: __z.state.lvOf(__z.S, 'corsi'), ufov: __z.state.lvOf(__z.S, 'ufov') })""")
    assert s['place'] == {'log': 3, 'math': 3, 'mem': 3, 'att': 3}, f'тест даёт ступени 1–4: {s}'
    assert s['sudoku'] == 7 and s['chain'] == 9 and s['corsi'] == 9 and s['ufov'] == 9, s
    pg.click('#plHome'); assert not pg.is_visible('#placeGo'), 'после теста призыв скрыт'
    txt = pg.inner_text('#tierSum')
    # seq сыгран до ур. 9 (ступень 5) — направление показывает реальную ступень; остальным играм тест дал старт со ступени 4
    assert txt.count('Ступень 4') == 3 and txt.count('Ступень 5') == 1, txt
    return f'ступени {s["place"]}'

def test_tiers_pre(x):
    """Экран перед игрой: выбор ступени ставит её первый уровень, описание меняется, клавиатура работает."""
    pg = x.page(); done_onb(pg); pg.evaluate("__z.openPre('digits')")
    assert pg.locator('.tierchip').count() == 7
    t1 = pg.inner_text('#tierText'); pg.click('.tierchip[data-tier="3"]')
    assert pg.get_attribute('.tierchip[data-tier="3"]', 'aria-checked') == 'true'
    assert pg.input_value('#lvRange') == '11' and pg.inner_text('#tierText') != t1
    pg.focus('.tierchip[data-tier="3"]'); pg.keyboard.press('ArrowRight')
    assert pg.input_value('#lvRange') == '15'
    pg.click('#preGo'); pg.wait_for_timeout(150)
    assert pg.evaluate('__z.run.lv') == 15 and pg.inner_text('#pLv').endswith('15')
    pg.evaluate('__z.finish()'); pg.wait_for_timeout(100)
    return 'ступень 4 → ур. 11, стрелка → ур. 15'

def test_results_compare(x):
    """Результат: при второй игре — сравнение с прошлым разом; новая ступень — только если выросла в игре."""
    pg = x.page(); done_onb(pg)
    pg.evaluate("__z.start('corsi', {lv: 3})"); pg.wait_for_timeout(100); pg.evaluate('__z.finish()'); pg.wait_for_timeout(100)
    assert pg.is_visible('.vs.first') and not pg.is_visible('.tierup')
    pg.click('#againBtn'); pg.wait_for_timeout(100)
    pg.evaluate("__z.run.lv = 6; __z.run.score = 120; __z.run.n = 8; __z.run.acc = 6"); pg.evaluate('__z.finish()'); pg.wait_for_timeout(100)
    cells = pg.eval_on_selector_all('.vs li b', 'els => els.map(e => e.textContent)')
    assert cells == ['+75%', '+3', '+120'], cells
    assert pg.is_visible('.tierup'), 'с 3-го на 6-й уровень — новая ступень'
    pg.click('#againBtn'); pg.wait_for_timeout(100)
    pg.evaluate("__z.run.lv = 6; __z.run.score = 100; __z.run.n = 8; __z.run.acc = 7"); pg.evaluate('__z.finish()'); pg.wait_for_timeout(100)
    assert pg.locator('.vs li').count() == 4 and 'сек на ответ' in pg.inner_text('.vs'), 'скорость появляется, когда есть прошлый темп'
    assert not pg.is_visible('.tierup'), 'без роста ступени — без сообщения'
    return 'сравнение и новая ступень показываются'

def test_reminder_ics(x):
    """Напоминание: файл .ics с выбранными днями и временем."""
    pg = x.page(); done_onb(pg); pg.click('#setBtn')
    pg.click('#remAdd'); assert 'хотя бы' in pg.inner_text('#remMsg')
    for i in (0, 2, 4): pg.check(f'.days input[value="{i}"]')
    pg.fill('#remTime', '08:15')
    with pg.expect_download() as d: pg.click('#remAdd')
    path = d.value.path(); ics = open(path, encoding='utf-8').read()
    assert d.value.suggested_filename == 'zerde.ics'
    assert 'RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR' in ics and 'T081500' in ics and 'Зерде' in ics, ics
    assert pg.evaluate('__z.S.prefs.remind') == {'days': [0, 2, 4], 'time': '08:15'}
    href = pg.get_attribute('#remAlt a', 'href')
    assert 'calendar.google.com' in href and 'BYDAY%3DMO%2CWE%2CFR' in href, href
    return 'Пн/Ср/Пт 08:15'

def test_data_export_wipe(x):
    """Мои данные: выгрузка JSON без токена; удаление всего возвращает онбординг."""
    pg = x.page(); done_onb(pg)
    pg.evaluate("__z.start('digits', {lv: 2})"); pg.wait_for_timeout(100); pg.evaluate('__z.finish()'); pg.wait_for_timeout(100)
    pg.evaluate("__z.S.account = {email: 'a@b.kz', token: 'tk_secret'}")
    pg.click('#toMenu'); pg.click('#setBtn')
    with pg.expect_download() as d: pg.click('#exportBtn')
    data = json.load(open(d.value.path(), encoding='utf-8'))
    assert data['app'] == 'zerde' and data['data']['v'] == 2 and 'tk_secret' not in json.dumps(data)
    assert data['data']['plays']['digits']
    pg.click('#wipeBtn'); assert 'ещё раз' in pg.inner_text('#wipeBtn')
    pg.click('#wipeBtn'); pg.wait_for_timeout(200)
    keys = pg.evaluate("Object.keys(localStorage).filter(k => k.startsWith('zerde')).sort()")
    st = pg.evaluate("({plays: __z.state.totalPlays(__z.S), onb: __z.S.onb.done})")
    assert st == {'plays': 0, 'onb': False} and pg.is_visible('#onb'), st
    assert keys == ['zerde-v2'], keys
    return 'выгрузка и удаление работают'

def test_accounts_flag(x):
    """Прототип аккаунта за флагом: код → вход → синхронизация; второе «устройство» получает прогресс."""
    pg = x.page(f'{x.http}/dist/zerde.html'); done_onb(pg); pg.click('#setBtn')
    assert not pg.is_visible('.acc'), 'без флага аккаунта нет'
    pg.goto(f'{x.http}/dist/zerde.html?flags=accounts'); pg.wait_for_timeout(200)
    pg.evaluate("__z.start('speed', {lv: 7})"); pg.wait_for_timeout(100); pg.evaluate("__z.run.score = 99; __z.finish()"); pg.wait_for_timeout(100)
    pg.click('#toMenu'); pg.click('#setBtn')
    pg.fill('#accEmailIn', 'bad'); pg.click('#accReq .big'); pg.wait_for_timeout(50)
    assert pg.evaluate("document.querySelector('#accEmailIn').validity.valid") is False
    pg.fill('#accEmailIn', 'test@zerde.kz'); pg.click('#accReq .big'); pg.wait_for_timeout(100)
    code = re.search(r'\d{6}', pg.inner_text('#accMsg')).group(0)
    pg.fill('#accCodeIn', '000000'); pg.click('#accVerify .big'); pg.wait_for_timeout(100)
    assert 'Неверный' in pg.inner_text('#accMsg')
    pg.fill('#accCodeIn', code); pg.click('#accVerify .big'); pg.wait_for_timeout(200)
    assert 'test@zerde.kz' in pg.inner_text('.acc') and 'Синхронизировано' in pg.inner_text('#accMsg')
    xp1 = pg.evaluate('__z.xp()'); dev1 = pg.evaluate('__z.S.device')
    # «второе устройство»: стираем локальный прогресс, сервер в том же браузере остаётся
    pg.evaluate("localStorage.removeItem('zerde-v2')"); pg.reload(); pg.wait_for_timeout(200)
    done_onb(pg); pg.click('#setBtn')
    assert pg.evaluate('__z.xp()') == 0 and pg.evaluate('__z.S.device') != dev1
    pg.fill('#accEmailIn', 'test@zerde.kz'); pg.click('#accReq .big'); pg.wait_for_timeout(100)
    assert 'минуту' in pg.inner_text('#accMsg'), 'частота запросов кода ограничена'
    pg.evaluate("""() => { const db = JSON.parse(localStorage.getItem('zerde-mock-server')); for (const e in db.sent) db.sent[e] = db.sent[e].map(x => x - 120000); localStorage.setItem('zerde-mock-server', JSON.stringify(db)); }""")
    pg.click('#accReq .big'); pg.wait_for_timeout(100)
    code = re.search(r'\d{6}', pg.inner_text('#accMsg')).group(0)
    pg.fill('#accCodeIn', code); pg.click('#accVerify .big'); pg.wait_for_timeout(200)
    assert pg.evaluate('__z.xp()') == xp1 and pg.evaluate("__z.state.lvOf(__z.S, 'speed')") >= 1
    pg.click('#accDel'); assert 'ещё раз' in pg.inner_text('#accDel'); pg.click('#accDel'); pg.wait_for_timeout(150)
    assert 'удалён' in pg.inner_text('#accMsg') and pg.is_visible('#accEmailIn') and pg.evaluate('__z.xp()') == xp1, 'аккаунт удалён, локальный прогресс остался'
    assert pg.evaluate("Object.keys(JSON.parse(localStorage.getItem('zerde-mock-server')).users).length") == 0
    return f'прогресс {xp1} XP перенесён на второе устройство; аккаунт удаляется'

def test_duel_board_flag(x):
    """Таблица дуэли за флагом: результат проверяется «сервером» и показывается с автоименем."""
    pg = x.page(f'{x.http}/dist/zerde.html?flags=board'); done_onb(pg); pg.evaluate("__z.show('home')")
    pg.fill('#duelIn', 'qs6-4821'); pg.press('#duelIn', 'Enter'); pg.wait_for_timeout(150)
    assert pg.inner_text('#pLv') == 'QS6-4821'
    pg.evaluate('__z.finish()'); pg.wait_for_timeout(300)
    b = pg.inner_text('#board')
    assert 'Результаты' in b and 'вы' in b and 'Ваше место: 1 из 1' in b, b
    pg.click('#againBtn'); pg.wait_for_timeout(100); pg.evaluate("__z.run.score = 99999; __z.run.n = 3; __z.finish()"); pg.wait_for_timeout(300)
    assert 'не принят' in pg.inner_text('#board')
    pg.click('#toMenu'); pg.fill('#duelIn', 'ZZ1-0000'); pg.click('#duelGo')
    assert 'не распознан' in pg.inner_text('#duelErr')
    return 'честный результат принят, невозможный отклонён'

def test_badges_streak(x):
    """Значки и серия: тренировка дня выдаёт значки с уведомлением, серия учитывает выходную неделю."""
    pg = x.page(); done_onb(pg); pg.evaluate("__z.show('home')")
    pg.click('#trainBtn'); pg.wait_for_timeout(100)
    for i in range(3):
        pg.evaluate("__z.run.n = 3; __z.finish()"); pg.wait_for_timeout(100)
        if i < 2: pg.click('#nextBtn'); pg.wait_for_timeout(100)
    assert pg.locator('.toast').count() >= 1 and 'значок' in pg.inner_text('#toasts').lower()
    got = pg.evaluate('Object.keys(__z.S.badges)')
    assert 'first' in got and 'daily' in got, got
    pg.click('#toMenu'); pg.click('.tab[data-view=stats]')
    assert pg.locator('.badge.got').count() == len(got)
    assert 'Серия недель' in pg.inner_text('.streak')
    return f'значки: {got}'

def test_lang_switch(x):
    """Переключение языка: lang у <html>, нет «сырых» ключей и пустых подписей на всех экранах."""
    pg = x.page(); done_onb(pg); out = []
    for lang, code in (('en', 'en'), ('ru', 'ru')):
        pg.evaluate("__z.show('home')")
        while pg.evaluate('document.documentElement.lang') != code: pg.click('#langBtn')
        for v in ('home', 'stats', 'sci', 'set'):
            pg.evaluate(f"__z.show('{v}')")
            txt = pg.inner_text('body')
            raw = re.findall(r'\b(?:tier[A-Z]\w+|place[A-Z]\w+|onb\w+|rem[A-Z]\w+|acc[A-Z]\w+|dAcc|dScore|badge[A-Z]\w+)\b', txt)
            assert not raw, f'{lang}/{v}: сырые ключи {raw}'
        pg.evaluate("__z.openPre('nback')"); assert pg.inner_text('#tierText').strip()
        out.append(lang)
    return 'ru/en без пропусков'

def test_a11y(x):
    """Доступность: имена у кнопок, цель касания ≥ 44 px, фокус с клавиатуры, ссылка «к содержимому»."""
    pg = x.page(w=360, h=760); done_onb(pg); report = []
    for v in ('home', 'stats', 'set', 'sci'):
        pg.evaluate(f"__z.show('{v}')")
        r = pg.evaluate("""() => { const bad = [], small = [];
          for (const el of document.querySelectorAll('button, a[href], input, select, summary, [role=radio]')) {
            if (!el.offsetParent && el.type !== 'checkbox') continue;
            const name = (el.getAttribute('aria-label') || el.textContent || el.value || el.title || (el.labels && el.labels[0] && el.labels[0].textContent) || '').trim();
            if (!name) bad.push(el.outerHTML.slice(0, 80));
            const r = el.getBoundingClientRect();
            if (el.matches('.srcs a, .skip, input[type=checkbox], input[type=range]')) continue;
            if (r.width && (r.height < 44 && r.width < 44 || r.height < 40)) small.push(el.outerHTML.slice(0, 60) + ` ${Math.round(r.width)}×${Math.round(r.height)}`);
          } return {bad, small}; }""")
        assert not r['bad'], f'{v}: элементы без имени {r["bad"]}'
        assert not r['small'], f'{v}: маленькие цели касания {r["small"]}'
        report.append(v)
    pg.evaluate("__z.show('home')"); pg.keyboard.press('Tab')
    assert pg.evaluate("document.activeElement.classList.contains('skip')"), 'первый Tab — ссылка «к содержимому»'
    pg.evaluate("document.querySelector('.gc').focus()"); pg.keyboard.press('Enter'); pg.wait_for_timeout(100)
    assert pg.is_visible('#pre'), 'карточка игры открывается с клавиатуры'
    outline = pg.evaluate("(() => { const b = document.querySelector('#preGo'); b.focus(); return getComputedStyle(b).outlineStyle })()")
    assert outline != 'none', 'видимый фокус'
    return 'экраны: ' + ', '.join(report)

def test_layout_360(x):
    """360 px: ни один экран не даёт горизонтальной прокрутки (ru/en)."""
    pg = x.page(w=360, h=760); done_onb(pg); n = 0
    for lang in ('ru', 'en'):
        pg.evaluate(f"__z.setLang('{lang}')")
        for js in ("__z.show('home')", "__z.show('stats')", "__z.show('set')", "__z.show('sci')", "__z.openPre('schulte')", "__z.openPre('pct')"):
            pg.evaluate(js); pg.wait_for_timeout(50)
            sw = pg.evaluate('document.documentElement.scrollWidth')
            assert sw <= 360, f'{lang} {js}: ширина {sw}'
            n += 1
        pg.evaluate("__z.start('loci', {lesson: 1, fixLv: 1, rounds: 1})"); pg.wait_for_timeout(100); pg.evaluate('__z.finish()'); pg.wait_for_timeout(100)
        assert pg.evaluate('document.documentElement.scrollWidth') <= 360
        pg.screenshot(path=str(OUT / f'res-{lang}-360.png'))
    for v in ('home', 'stats', 'set'):
        pg.evaluate(f"__z.show('{v}')"); pg.screenshot(path=str(OUT / f'{v}-360.png'), full_page=True)
    return f'{n} экранов'

def test_calm_mode(x):
    """Спокойный режим: игры на время идут раундами, показ дольше в 1,6 раза, но не в дуэли."""
    pg = x.page(); done_onb(pg); pg.evaluate("__z.S.prefs.calm = true")
    pg.evaluate("__z.start('speed', {lv: 3})")
    r = pg.evaluate("({end: __z.run.end, rounds: __z.run.rounds})"); assert r == {'end': 0, 'rounds': 15}, r
    assert pg.evaluate("__z.G.ufov.gen(1).ms") == 640, 'ufov: 400 мс × 1,6'
    pg.evaluate("__z.start('speed', {duel: {id: 'speed', lv: 3, seed: 1111, code: 'QS3-1111'}})")
    assert pg.evaluate('__z.run.end') > 0, 'в дуэли таймер обычный'
    pg.click('#quit')
    return 'раунды вместо таймера, ×1,6, дуэль без поблажек'

def test_offline_pwa(x):
    """PWA: манифест и service worker; после первой загрузки сайт открывается без сети."""
    c = x.b.new_context(viewport={'width': 390, 'height': 844})
    pg = x.page(f'{x.http}/dist/site/index.html', ctx=c, wait=300)
    assert pg.evaluate("navigator.serviceWorker.ready.then(() => true)"), 'service worker не установился'
    pg.reload(); pg.wait_for_timeout(300)
    assert pg.evaluate("!!navigator.serviceWorker.controller"), 'service worker не управляет страницей'
    man = pg.evaluate("fetch('manifest.webmanifest').then(r => r.json())")
    assert man['display'] == 'standalone' and len(man['icons']) == 3
    c.set_offline(True)
    pg.reload(); pg.wait_for_timeout(400)
    n = pg.locator('.gc').count(); assert pg.is_visible('#home') and n == 19, f'без сети приложение не открылось (карточек: {n})'
    pg.evaluate("__z.start('digits', {lv: 1})"); pg.wait_for_timeout(100)
    assert pg.is_visible('#stage')
    c.close()
    return 'офлайн-перезагрузка работает'

def test_old_storage_unavailable(x):
    """Если localStorage недоступен (приватный режим, песочница) — приложение работает в памяти."""
    pg = x.page(init="Object.defineProperty(window, 'localStorage', { get() { throw new Error('denied'); } });")
    assert pg.is_visible('#onb')
    assert 'запретил' in pg.inner_text('#toasts'), 'человек предупреждён, что прогресс не сохранится'
    pg.click('#onbNext'); pg.click('#onbNext'); pg.click('#onbGo'); pg.wait_for_timeout(100)
    assert pg.is_visible('#stage')
    return 'работает без хранилища'

def test_course(x):
    """Курс как данные: 4 урока, урок 4 — «Числовой ряд» на ур. 7 из 5 раундов, зачёт с 60%, значок за курс."""
    pg = x.page(); done_onb(pg); pg.evaluate("__z.show('home')")
    assert pg.locator('.les').count() == 4
    pg.click('.les[data-l="4"]'); assert 'Для зачёта нужно 60%' in pg.inner_text('#lesson')
    pg.click('#lesGo'); pg.wait_for_timeout(150)
    r = pg.evaluate("({id: __z.run.id, lv: __z.run.lv, rounds: __z.run.rounds, fixed: __z.run.fixed})")
    assert r == {'id': 'digits', 'lv': 7, 'rounds': 5, 'fixed': True}, r
    pg.evaluate("__z.run.n = 5; __z.run.acc = 2; __z.finish()"); pg.wait_for_timeout(100)
    assert 'попробуйте' in pg.inner_text('#res').lower() and pg.is_visible('#againBtn')
    pg.click('#againBtn'); pg.wait_for_timeout(100)
    pg.evaluate("__z.run.n = 5; __z.run.acc = 5; __z.finish()"); pg.wait_for_timeout(100)
    assert pg.evaluate("__z.S.course['loci.4']") == 1
    for n in (1, 2, 3):
        pg.evaluate(f"__z.start('loci', {{course: 'loci', lesson: {n}, fixLv: 1, rounds: 1}})"); pg.wait_for_timeout(80)
        pg.evaluate("__z.run.n = 1; __z.run.acc = 1; __z.finish()"); pg.wait_for_timeout(80)
    assert 'course' in pg.evaluate('Object.keys(__z.S.badges)')
    pg.click('#toLesson'); assert pg.is_visible('#lesson')
    return 'уроки, порог 60%, значок'

def test_home_structure(x):
    """Главный экран (AC-2): одна главная кнопка в первом экране, ступени 4 направлений рядом, задача дня второстепенна."""
    pg = x.page(w=390, h=844); done_onb(pg); pg.evaluate("__z.show('home')")
    bigs = pg.evaluate("[...document.querySelectorAll('#home .big')].filter(b => { const r = b.getBoundingClientRect(); return b.offsetParent && r.top < innerHeight; }).map(b => b.id || b.textContent)")
    assert bigs == ['trainBtn'], f'в первом экране должна быть одна главная кнопка: {bigs}'
    assert pg.evaluate("document.querySelector('#pzBtn').classList.contains('ghost')")
    assert pg.locator('#tierSum .tsrow').count() == 4
    top = pg.evaluate("document.querySelector('#tierSum').getBoundingClientRect().top")
    pg.click('#tierSum a[href="#dir-mem"]'); pg.wait_for_timeout(300)
    assert abs(pg.evaluate("document.querySelector('#dir-mem').getBoundingClientRect().top")) < 120, 'переход к играм направления'
    pg.evaluate("__z.show('home')")
    pg.screenshot(path=str(OUT / 'home-390.png'))
    w = x.page(w=1280, h=800); done_onb(w); w.evaluate("__z.show('home')"); w.screenshot(path=str(OUT / 'home-1280.png'))
    return f'сводка ступеней на {round(top)} px от верха (390 px)'

def test_security_site(x):
    """Сайт: CSP без нарушений в обычной работе, внедрённый скрипт не выполняется, во чужом фрейме не работает."""
    c = x.b.new_context(viewport={'width': 390, 'height': 844})
    pg = c.new_page(); viol = []
    pg.add_init_script("addEventListener('securitypolicyviolation', e => (window.__viol = window.__viol || []).push(e.violatedDirective + ' ' + e.blockedURI))")
    pg.on('pageerror', lambda e: x.errors.append(str(e)))
    c.route(re.compile(r'https://fonts\.(googleapis|gstatic)\.com/.*'), lambda r: r.abort())
    pg.goto(f'{x.http}/dist/site/index.html?flags=test'); pg.wait_for_timeout(300)
    assert pg.evaluate("!!document.querySelector('meta[http-equiv=Content-Security-Policy]')")
    pg.evaluate("__z.S.onb = {done: true, at: 1}")
    for js in ("__z.show('stats')", "__z.show('set')", "__z.show('sci')", "__z.openPre('pct')", "__z.start('digits', {lv: 2})", "__z.finish()", "__z.show('home')"):
        pg.evaluate(js); pg.wait_for_timeout(80)
    assert pg.evaluate("(window.__viol || []).length") == 0, pg.evaluate("window.__viol")
    pg.evaluate("""document.body.insertAdjacentHTML('beforeend', '<img src=x onerror="window.__xss=1"><a id=jl href="javascript:window.__xss=2">x</a>'); const s = document.createElement('script'); s.textContent = 'window.__xss=3'; document.body.append(s); document.getElementById('jl').click()""")
    pg.wait_for_timeout(200)
    assert pg.evaluate("window.__xss") is None, 'внедрённый код выполнился'
    assert pg.evaluate("(window.__viol || []).length") >= 2, 'CSP должен был заблокировать и сообщить'
    framer = c.new_page(); framer.set_content(f'<iframe id=f src="{x.http}/dist/site/index.html" width=400 height=600></iframe>'); framer.wait_for_timeout(800)
    shown = framer.frames[1].evaluate("getComputedStyle(document.documentElement).display !== 'none'") if len(framer.frames) > 1 else False
    assert not shown or framer.url.startswith('http'), 'в чужом фрейме приложение видно и кликабельно'
    headers = open(DIST / 'site/_headers', encoding='utf-8').read()
    assert "frame-ancestors 'none'" in headers and 'nosniff' in headers
    c.close()
    return 'CSP: 0 нарушений, 3 вида внедрения заблокированы, чужой фрейм пуст'

def test_xss_probes(x):
    """Вредные данные в хранилище и от «сервера» не исполняются и не ломают экраны."""
    evil = '<img src=x onerror="window.__xss=1">'
    payload = {'v': 2, 'device': 'dabcdefgh', 'prefs': {'lang': evil, 'goal': evil, 'remind': {'days': [evil], 'time': evil}},
               'xp': {'dabcdefgh': evil}, 'lv': {'digits': {'v': evil, 'at': 1}}, 'best': {'digits': evil}, 'last': {'digits': {'score': evil, 'acc': evil, 'lv': evil, 'at': 1}},
               'first': {'digits': {'v': evil}}, 'duel': {evil: 5}, 'badges': {evil: {'at': 1}}, 'trained': evil, 'puzzle': {evil: 1},
               'account': {'email': evil + '@x.kz', 'token': evil}, 'onb': {'done': True, 'at': 1}, '__proto__': {'polluted': 1}}
    pg = x.page(init="localStorage.setItem('zerde-v2', " + json.dumps(json.dumps(payload)) + ")")
    for js in ("__z.show('home')", "__z.show('stats')", "__z.show('set')", "__z.openPre('digits')", "__z.show('sci')"):
        pg.evaluate(js); pg.wait_for_timeout(50)
    assert pg.evaluate("window.__xss") is None and pg.evaluate("({}).polluted") is None
    assert pg.evaluate("document.querySelectorAll('img').length") == 0
    s = pg.evaluate("({lang: __z.S.prefs.lang, lv: __z.state.lvOf(__z.S, 'digits'), acc: __z.S.account, duel: Object.keys(__z.S.duel).length})")
    assert s == {'lang': 'ru', 'lv': 1, 'acc': None, 'duel': 0}, s
    # «сервер» вернул вредные строки таблицы дуэли
    pg.goto(f'file://{DIST}/zerde.html?flags=board'); pg.wait_for_timeout(200)
    pg.evaluate("""() => { localStorage.setItem('zerde-mock-server', JSON.stringify({v: 2, users: {}, codes: {}, sent: {}, sessions: {}, boards: {'QS6-4821': {
        devil0000: {score: '<img src=x onerror="window.__xss=2">', acc: '<b>9</b>', at: 1}, '<script>': {score: 1}}}})); __z.S.onb = {done: true, at: 1}; __z.show('home'); }""")
    pg.fill('#duelIn', 'QS6-4821'); pg.click('#duelGo'); pg.wait_for_timeout(100); pg.evaluate('__z.finish()'); pg.wait_for_timeout(300)
    assert pg.evaluate("window.__xss") is None and pg.evaluate("document.querySelectorAll('#board img, #board b b').length") == 0
    return 'хранилище и таблица дуэли — без исполнения'

def test_foolproof(x):
    """Защита от дурака: код из сообщения и русской раскладки, подтверждение выхода, две вкладки, удаление в другой вкладке."""
    pg = x.page(); done_onb(pg); pg.evaluate("__z.show('home')")
    pg.fill('#duelIn', 'Зерде · дуэль QS6-4821 · Быстрые примеры: 45 очков, точность 90%')
    assert 'QS6-4821' in pg.inner_text('#duelHint') and 'Быстрые примеры' in pg.inner_text('#duelHint')
    pg.fill('#duelIn', 'ЙЫ6-4821'); assert 'QS6-4821' in pg.inner_text('#duelHint')
    pg.click('#duelGo'); pg.wait_for_timeout(100); assert pg.inner_text('#pLv') == 'QS6-4821'
    pg.click('#quit'); assert pg.is_visible('#home'), 'без ответов — выход сразу'
    pg.evaluate("__z.start('chain', {lv: 1})"); pg.wait_for_timeout(80); pg.evaluate("__z.run.n = 1")
    pg.click('#quit'); assert pg.is_visible('#play') and 'ещё раз' in pg.inner_text('#pMsg'), 'первое нажатие — предупреждение'
    pg.click('#quit'); assert pg.is_visible('#home'), 'второе — выход'
    # две вкладки: прогресс из одной не теряется в другой
    a = pg; b = a.context.new_page(); b.goto(a.url); b.wait_for_timeout(250)
    a.evaluate("__z.start('digits', {lv: 2})"); a.wait_for_timeout(80); a.evaluate("__z.run.n = 3; __z.run.score = 30; __z.finish()"); a.wait_for_timeout(150)
    b.evaluate("__z.start('speed', {lv: 2})"); b.wait_for_timeout(80); b.evaluate("__z.run.n = 3; __z.run.score = 30; __z.finish()"); b.wait_for_timeout(150)
    plays = b.evaluate("({d: __z.state.playsN(__z.S, 'digits'), s: __z.state.playsN(__z.S, 'speed')})")
    assert plays == {'d': 1, 's': 1}, f'вторая вкладка затёрла прогресс первой: {plays}'
    # удаление данных во второй вкладке не «воскрешается» первой
    b.click('#toMenu'); b.click('#setBtn'); b.click('#wipeBtn'); b.click('#wipeBtn'); b.wait_for_timeout(250)
    a.wait_for_timeout(250)
    assert a.evaluate("__z.state.totalPlays(__z.S)") == 0, 'первая вкладка вернула удалённые данные'
    a.click('#toMenu') if a.is_visible('#toMenu') else None
    a.evaluate("__z.start('pairs', {lv: 1})"); a.wait_for_timeout(80); a.evaluate("__z.finish()"); a.wait_for_timeout(100)
    assert a.evaluate("JSON.parse(localStorage.getItem('zerde-v2')).plays.digits") is None
    return 'код из сообщения и раскладки, выход в 2 нажатия, 2 вкладки без потерь'

def test_save_failure(x):
    """Память браузера заполнена: человек видит предупреждение, игра продолжается."""
    pg = x.page(init="const _s = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'zerde-v2' && window.__full) throw new DOMException('full', 'QuotaExceededError'); return _s.call(this, k, v); };")
    done_onb(pg); pg.evaluate("window.__full = true")
    pg.evaluate("__z.start('digits', {lv: 2})"); pg.wait_for_timeout(80); pg.evaluate("__z.finish()"); pg.wait_for_timeout(150)
    assert pg.is_visible('#res') and 'Не удалось сохранить' in pg.inner_text('#toasts')
    return 'предупреждение показано'

def test_android_page(x):
    """Страница для APK (file:// внутри WebView): CSP без нарушений, внедрённый код не работает, прогресс переживает перезапуск, вместо файла — «Скопировать»."""
    url = (DIST / 'android/index.html').as_uri()
    pg = x.page(url, init="addEventListener('securitypolicyviolation', e => (window.__viol = window.__viol || []).push(e.violatedDirective + ' ' + e.blockedURI))")
    assert pg.evaluate("document.querySelector('meta[name=zerde-shell]').content") == 'android'
    csp = pg.evaluate("document.querySelector('meta[http-equiv=Content-Security-Policy]').content")
    assert "default-src 'none'" in csp and "connect-src 'none'" in csp and "'self'" not in csp, csp
    assert pg.is_visible('#onb')
    pg.click('#onbNext'); pg.click('#onbNext'); pg.click('#onbGo'); pg.wait_for_timeout(200)
    assert pg.is_visible('#play'), 'первая игра не началась'
    pg.evaluate("__z.run.n = 3; __z.run.score = 30; __z.finish()"); pg.wait_for_timeout(150)
    for js in ("__z.show('stats')", "__z.show('sci')", "__z.openPre('pct')", "__z.start('stroop', {lv: 3})", "__z.finish()", "__z.show('home')"):
        pg.evaluate(js); pg.wait_for_timeout(80)
    assert pg.evaluate("(window.__viol || []).length") == 0, pg.evaluate("window.__viol")
    pg.reload(); pg.wait_for_timeout(300)
    st = pg.evaluate("({onb: __z.S.onb.done, plays: __z.state.totalPlays(__z.S), mem: localStorage.length > 0})")
    assert st['onb'] and st['plays'] >= 2 and not pg.is_visible('#onb'), f'прогресс не пережил перезапуск: {st}'
    pg.evaluate("__z.show('set')"); pg.wait_for_timeout(80)
    pg.click('#exportBtn'); pg.wait_for_timeout(150)
    assert 'Скопировать мои данные' in pg.inner_text('#resetMsg'), 'нет подсказки про копирование'
    pg.evaluate("""const s = document.createElement('script'); s.textContent = 'window.__xss=1'; document.body.append(s);
        document.body.insertAdjacentHTML('beforeend', '<img src=x onerror="window.__xss=2">')""")
    pg.wait_for_timeout(150)
    assert pg.evaluate("window.__xss") is None, 'внедрённый код выполнился'
    # Chrome reports the blocked probe in the console; that is the expected outcome, not an app error
    x.errors[:] = [e for e in x.errors if 'Content Security Policy' not in e]
    return f"0 нарушений CSP, {st['plays']} игры сохранились после перезапуска"

TESTS = [v for k, v in list(globals().items()) if k.startswith('test_')]

def main():
    only = sys.argv[1:]
    res = []
    with sync_playwright() as pw:
        x = Ctx(pw)
        try:
            for t in TESTS:
                if only and t.__name__.replace('test_', '') not in only and t.__name__ not in only: continue
                t0 = time.time(); before = len(x.errors)
                try:
                    msg = t(x) or ''
                    errs = x.errors[before:]
                    if errs: raise AssertionError('ошибки в консоли: ' + ' | '.join(errs[:5]))
                    res.append((True, t.__name__, msg, time.time() - t0))
                    print(f'ok    {t.__name__:28s} {time.time() - t0:5.1f}s  {msg}', flush=True)
                except Exception as e:
                    res.append((False, t.__name__, str(e), time.time() - t0))
                    print(f'FAIL  {t.__name__:28s} {time.time() - t0:5.1f}s  {e}', flush=True)
                    if os.environ.get('TRACE'): traceback.print_exc()
        finally:
            x.close()
    failed = [r for r in res if not r[0]]
    print(f'\nИтого: {len(res) - len(failed)} из {len(res)} прошли')
    (OUT / 'report.json').write_text(json.dumps([{'ok': a, 'name': b, 'msg': c, 'sec': round(d, 1)} for a, b, c, d in res], ensure_ascii=False, indent=1))
    sys.exit(1 if failed else 0)

if __name__ == '__main__':
    main()
