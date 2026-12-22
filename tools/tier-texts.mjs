// Generator of the 7 tier descriptions for every game (teams CT + PL).
// Takes tier boundaries from the game modules (field tiers) and difficulty parameters from PARAMS,
// writes texts to content/{ru,en}.json → games.<id>.tiers[0..6].
//
//   node tools/tier-texts.mjs           — fill only empty texts (editors' changes are kept)
//   node tools/tier-texts.mjs --force   — overwrite all texts
//   node tools/tier-texts.mjs --print   — print texts without writing
//
// PARAMS mirrors the formulas in the game code. If you change a formula in a game, change it here too:
// tests/unit/tiers.test.mjs checks PARAMS against the game generators wherever possible.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LANGS = ['ru', 'en'];

// ── numbers and word forms ──────────────────────────────────────────
const dec = (x, l) => {
  const s = (Math.round(x * 10) / 10).toFixed(1).replace(/\.0$/, '');
  return l === 'en' ? s : s.replace('.', ',');
};
const ruForm = (n, [one, few, many]) => {
  const a = Math.abs(n) % 100, b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b === 1) return one;
  if (b >= 2 && b <= 4) return few;
  return many;
};
// Unit after a number or range: the form follows the last number (as in «3–4 цифры», «5–6 цифр»).
// A template object evaluates all three languages at once, so the function looks at the forms passed, not at l.
const unit = (l, n, ru, _unused, en) => Array.isArray(ru) ? ruForm(n, ru) : (n === 1 ? en[0] : en[1]);
const span = (a, b, f = String) => (a === b ? f(a) : `${f(a)}–${f(b)}`);

// ── difficulty parameters per level (mirror of the game code) ───────
export const PARAMS = {
  corsi: lv => ({ len: 2 + Math.ceil(lv / 2), grid: lv <= 5 ? 3 : lv <= 12 ? 4 : 5 }),
  digits: lv => ({ len: 2 + Math.ceil(lv / 2), rev: lv >= 8 }),
  pairs: lv => ({ np: Math.min(10, 2 + Math.ceil(lv / 2)), prev: Math.max(0, 2600 - lv * 170) }),
  changed: lv => ({ n: Math.min(14, 2 + Math.ceil(lv / 1.6)), show: Math.max(1500, 3600 - lv * 100) }),
  nback: lv => ({ N: lv <= 7 ? 1 : lv <= 14 ? 2 : 3, step: 2500 - ((lv - 1) % 7) * 150 }),
  loci: lv => ({ n: Math.min(12, 3 + Math.ceil(lv / 2)), extra: lv >= 12 ? 4 : lv >= 6 ? 2 : 0, tips: lv <= 3 }),
  chain: lv => ({ steps: 2 + Math.ceil(lv / 3), am: lv < 6 ? 9 : lv < 13 ? 19 : 39, muldiv: lv >= 6 }),
  speed: lv => ({ tier: Math.ceil(lv / 4) }),
  make: lv => ({ cnt: lv <= 5 ? 3 : lv <= 14 ? 4 : 5, ops: lv <= 3 ? 2 : lv <= 9 ? 3 : 4, top: lv <= 9 ? 9 : 12 }),
  pct: lv => ({ types: 1 + [3, 6, 9, 12, 15].filter(x => lv >= x).length }),
  cmp: lv => ({ tier: Math.ceil(lv / 4) }),
  schulte: lv => { const n = lv <= 3 ? 3 : lv <= 9 ? 4 : 5, mix = lv >= 17; return { grid: n, mix, par: Math.round(n * n * (Math.max(0.8, 1.9 - lv * 0.06) + (mix ? 0.6 : 0))) }; },
  stroop: lv => ({ colors: lv < 8 ? 4 : lv < 14 ? 5 : 6, shuffle: lv >= 6, flip: lv >= 12, cong: Math.round(Math.max(0.1, 0.45 - lv * 0.03) * 100) }),
  gonogo: lv => ({ dis: lv < 5 ? 2 : lv < 12 ? 3 : 4, dur: Math.max(450, 1150 - lv * 35) }),
  sw: lv => ({ pS: Math.min(0.6, 0.2 + lv * 0.025), dl: Math.max(1200, 3500 - lv * 110) }),
  ufov: lv => ({ ms: Math.max(17, Math.round(400 * Math.pow(0.85, lv - 1))), dis: lv >= 14 ? 2 : lv >= 6 ? 1 : 0, ring: lv >= 13 ? 2 : 1 }),
  seq: lv => ({ types: [1, 3, 5, 7, 9, 11, 13, 15, 17].filter(x => x <= lv).length }),
  sudoku: lv => ({ n: lv > 8 ? 6 : 4, holes: lv > 8 ? Math.min(22, 14 + (lv - 9)) : Math.min(10, 5 + Math.ceil(lv / 2)) }),
  anag: lv => ({ len: lv <= 3 ? 4 : lv <= 7 ? 5 : lv <= 12 ? 6 : lv <= 16 ? 7 : 8 }),
};

// ── templates: (params at tier start a, at tier end b, language) → text ──
const SEQ_TYPES = {
  ru: ['прибавление', 'вычитание', 'умножение', 'два чередующихся ряда', 'растущий шаг', 'квадраты', 'Фибоначчи', '×2 и сдвиг', 'смешанные шаги'],
  en: ['adding', 'subtracting', 'multiplying', 'two interleaved rows', 'growing step', 'squares', 'Fibonacci', '×2 plus a shift', 'mixed steps'],
};
const PCT_TYPES = {
  ru: ['процент от числа', 'цена со скидкой', 'счёт с чаевыми', 'на сколько процентов выросла цена', 'цена до скидки', 'две скидки подряд'],
  en: ['percent of a number', 'price after a discount', 'bill with a tip', 'by what percent a price rose', 'price before a discount', 'two discounts in a row'],
};
const SPEED_TIERS = {
  ru: ['+ и − в пределах 20', '+ и − с числами до 30', 'таблица умножения', 'двузначные + и −, умножение до 12×9', 'все четыре действия, трёхзначные + и −', 'умножение и деление двузначных'],
  en: ['+ and − within 20', '+ and − with numbers up to 30', 'times tables', 'two-digit + and −, products up to 12×9', 'all four operations, three-digit + and −', 'multiplying and dividing two-digit numbers'],
};
const CMP_TIERS = {
  ru: ['двузначные числа', 'суммы', 'произведения', 'дроби', 'проценты от чисел'],
  en: ['two-digit numbers', 'sums', 'products', 'fractions', 'percents of numbers'],
};
const OPS = { 2: '+ −', 3: '+ − ×', 4: '+ − × ÷' };
const sec = (ms, l) => dec(ms / 1000, l);
const listNew = (all, a, b, l) => {
  const names = all[l].slice(0, b.types);
  const added = all[l].slice(a.prevTypes ?? 0, b.types);
  return { names, added };
};

const T = {
  corsi: (a, b, l) => {
    const n = span(a.len, b.len);
    return { ru: `Поле ${a.grid}×${a.grid}, ${n} ${unit(l, b.len, ['клетка', 'клетки', 'клеток'])}`, en: `${a.grid}×${a.grid} grid, ${n} ${unit(l, b.len, 0, 0, ['cell', 'cells'])}` }[l]
      + (a.grid !== b.grid ? { ru: `, затем поле ${b.grid}×${b.grid}`, en: `, then a ${b.grid}×${b.grid} grid` }[l] : '');
  },
  digits: (a, b, l) => {
    const n = span(a.len, b.len);
    const base = { ru: `${n} ${unit(l, b.len, ['цифра', 'цифры', 'цифр'])}`, en: `${n} digits` }[l];
    if (a.rev) return base + { ru: ', часть — в обратном порядке', en: ', some in reverse order' }[l];
    if (b.rev) return base + { ru: ', в конце — и в обратном порядке', en: ', reverse order at the end' }[l];
    return base + { ru: ', в прямом порядке', en: ', forward order' }[l];
  },
  pairs: (a, b, l) => {
    const n = span(a.np, b.np);
    const base = { ru: `${n} ${unit(l, b.np, ['пара', 'пары', 'пар'])} карточек`, en: `${n} pairs of cards` }[l];
    if (!b.prev) return base + { ru: ', без предварительного показа', en: ', no preview' }[l];
    return base + { ru: `, показ перед игрой ${span(sec(a.prev, l), sec(b.prev, l))} с`, en: `, ${span(sec(a.prev, l), sec(b.prev, l))} s preview` }[l];
  },
  changed: (a, b, l) => {
    const n = span(a.n, b.n), s = span(sec(a.show, l), sec(b.show, l));
    return { ru: `${n} ${unit(l, b.n, ['фигура', 'фигуры', 'фигур'])}, на запоминание ${s} с`, en: `${n} shapes, ${s} s to memorize` }[l];
  },
  nback: (a, b, l) => {
    const s = span(sec(a.step, l), sec(b.step, l));
    return { ru: `${a.N} ${unit(l, a.N, ['шаг', 'шага', 'шагов'])} назад, темп ${s} с`, en: `${a.N}-back, a step every ${s} s` }[l];
  },
  loci: (a, b, l) => {
    const n = span(a.n, b.n);
    let s = { ru: `${n} ${unit(l, b.n, ['предмет', 'предмета', 'предметов'])}`, en: `${n} items` }[l];
    if (a.tips) s += { ru: ', с подсказками к образам', en: ', with imagery tips' }[l];
    const ex = b.extra;
    if (ex) s += { ru: `, +${ex} ${ruForm(ex, ['лишний', 'лишних', 'лишних'])} при проверке`, en: `, +${ex} decoys at recall` }[l];
    return s;
  },
  chain: (a, b, l) => {
    const n = span(a.steps, b.steps);
    const ops = a.muldiv ? { ru: '+, −, × и ÷', en: '+, −, × and ÷' }[l] : { ru: 'только + и −', en: '+ and − only' }[l];
    return { ru: `${n} ${unit(l, b.steps, ['действие', 'действия', 'действий'])}, шаги до ${a.am}, ${ops}`, en: `${n} steps, numbers up to ${a.am}, ${ops}` }[l];
  },
  speed: (a, b, l) => SPEED_TIERS[l][a.tier - 1] + (a.tier !== b.tier ? ` → ${SPEED_TIERS[l][b.tier - 1]}` : ''),
  make: (a, b, l) => {
    const cnt = span(a.cnt, b.cnt), ops = OPS[a.ops] + (a.ops !== b.ops ? ` → ${OPS[b.ops]}` : '');
    return { ru: `${cnt} ${unit(l, b.cnt, ['число', 'числа', 'чисел'])} до ${a.top}, действия ${ops}`, en: `${cnt} numbers up to ${a.top}, operations ${ops}` }[l];
  },
  pct: (a, b, l) => {
    const names = PCT_TYPES[l].slice(0, b.types);
    const fresh = names.slice(a.prevTypes ?? 0);
    if (a.prevTypes == null) return { ru: 'Задачи: ', en: 'Tasks: ' }[l] + names.join(', ');
    if (!fresh.length) return { ru: 'Все виды задач, крупнее числа', en: 'All task types, bigger numbers' }[l];
    return { ru: 'Добавляется: ', en: 'New: ' }[l] + fresh.join(', ');
  },
  cmp: (a, b, l) => {
    const x = Math.min(a.tier, 5), y = Math.min(b.tier, 5);
    return { ru: 'Сравниваем ', en: 'Compare ' }[l] + CMP_TIERS[l][x - 1] + (x !== y ? ` → ${CMP_TIERS[l][y - 1]}` : '');
  },
  schulte: (a, b, l) => {
    let s = { ru: `Таблица ${a.grid}×${a.grid}`, en: `${a.grid}×${a.grid} table` }[l];
    if (a.grid !== b.grid) s += ` → ${b.grid}×${b.grid}`;
    const par = span(a.par, b.par);
    s += { ru: `, норматив ${par} с`, en: `, target ${par} s` }[l];
    if (a.mix) s += { ru: ', числа перемешиваются', en: ', numbers reshuffle' }[l];
    return s;
  },
  stroop: (a, b, l) => {
    let s = { ru: `${span(a.colors, b.colors)} ${unit(l, b.colors, ['цвет', 'цвета', 'цветов'])}`, en: `${span(a.colors, b.colors)} colours` }[l];
    s += a.shuffle ? { ru: ', кнопки вперемешку', en: ', shuffled buttons' }[l] : { ru: ', кнопки на месте', en: ', fixed buttons' }[l];
    if (a.flip) s += { ru: ', бывает «по слову»', en: ', sometimes “by word”' }[l];
    const c = span(a.cong, b.cong);
    s += { ru: `, совпадений ${c}%`, en: `, ${c}% congruent` }[l];
    return s;
  },
  gonogo: (a, b, l) => {
    const d = span(a.dur, b.dur);
    return { ru: `${a.dis} ${unit(l, a.dis, ['вид', 'вида', 'видов'])} помех, фигура видна ${d} мс`, en: `${a.dis} kinds of distractors, shape shown for ${d} ms` }[l];
  },
  sw: (a, b, l) => {
    const p = span(Math.round(a.pS * 100), Math.round(b.pS * 100)), d = span(sec(a.dl, l), sec(b.dl, l));
    return { ru: `Смена правила ${p}%, на ответ ${d} с`, en: `Rule switches ${p}%, ${d} s to answer` }[l];
  },
  ufov: (a, b, l) => {
    let s = { ru: `Показ ${span(a.ms, b.ms)} мс`, en: `Shown for ${span(a.ms, b.ms)} ms` }[l];
    s += a.ring === 2 ? { ru: ', 16 мест на краю', en: ', 16 edge positions' }[l] : { ru: ', 8 мест на краю', en: ', 8 edge positions' }[l];
    const DIS = [{ ru: 'без помех', en: 'no distractors' }, { ru: 'с помехами', en: 'with distractors' }, { ru: 'много помех', en: 'many distractors' }];
    s += ', ' + DIS[a.dis][l] + (a.dis !== b.dis ? ' → ' + DIS[b.dis][l] : '');
    return s;
  },
  seq: (a, b, l) => {
    const names = SEQ_TYPES[l].slice(0, b.types);
    if (a.prevTypes == null) return { ru: 'Ряды: ', en: 'Patterns: ' }[l] + names.join(', ');
    const fresh = names.slice(a.prevTypes);
    if (!fresh.length) return { ru: 'Все виды рядов вперемешку', en: 'All pattern types mixed' }[l];
    return { ru: 'Добавляются ряды: ', en: 'New patterns: ' }[l] + fresh.join(', ');
  },
  sudoku: (a, b, l) => {
    const h = span(a.holes, b.holes);
    return { ru: `Поле ${a.n}×${a.n}, ${h} ${unit(l, b.holes, ['пустая клетка', 'пустые клетки', 'пустых клеток'])}`, en: `${a.n}×${a.n} grid, ${h} empty cells` }[l]
      + (a.n !== b.n ? { ru: `, затем ${b.n}×${b.n}`, en: `, then ${b.n}×${b.n}` }[l] : '');
  },
  anag: (a, b, l) => {
    const n = span(a.len, b.len);
    return { ru: `Слова из ${n} ${unit(l, b.len, ['буквы', 'букв', 'букв'])}`, en: `${n}-letter words` }[l];
  },
};

// ── tier boundaries from the game modules ───────────────────────────
export async function loadGames() {
  const { GAME_LIST } = await import(path.join(ROOT, 'src/games/index.js'));
  return GAME_LIST.map(x => x.game);
}

export function tierRanges(g) {
  return g.tiers.map((a, i) => [a, i < 6 ? g.tiers[i + 1] - 1 : g.max]);
}

export function makeTexts(g) {
  const P = PARAMS[g.id], tpl = T[g.id];
  if (!P || !tpl) throw new Error(`нет параметров или шаблона для ${g.id}`);
  const out = {};
  for (const l of LANGS) {
    let prevTypes = null;
    out[l] = tierRanges(g).map(([a, b], i) => {
      const pa = { ...P(a), prevTypes: i ? prevTypes : null }, pb = P(b);
      prevTypes = pb.types;
      let txt = tpl(pa, pb, l);
      return txt.charAt(0).toUpperCase() + txt.slice(1);
    });
    // identical neighbouring descriptions are marked as consolidation (honestly: the parameters do not change)
    const raw = out[l].slice();
    out[l] = raw.map((s, i) => (i && s === raw[i - 1]
      ? { ru: `Как ступень ${i} — закрепление: быстрее и точнее`, en: `As tier ${i} — consolidate: faster, more accurate` }[l]
      : s));
  }
  return out;
}

async function main() {
  const force = process.argv.includes('--force'), print = process.argv.includes('--print');
  const games = await loadGames();
  const files = Object.fromEntries(LANGS.map(l => [l, JSON.parse(fs.readFileSync(path.join(ROOT, 'content', l + '.json'), 'utf8'))]));
  let filled = 0;
  for (const g of games) {
    const tx = makeTexts(g);
    for (const l of LANGS) {
      const slot = files[l].games[g.id];
      slot.tiers = slot.tiers || Array(7).fill('');
      tx[l].forEach((s, i) => {
        if (print) console.log(`${g.id} ${l} ${i + 1} [${tierRanges(g)[i].join('–')}]: ${s}`);
        if (force || !slot.tiers[i]) { slot.tiers[i] = s; filled++; }
      });
    }
  }
  if (!print) {
    for (const l of LANGS) fs.writeFileSync(path.join(ROOT, 'content', l + '.json'), JSON.stringify(files[l], null, 1) + '\n');
    console.log(`тексты ступеней: заполнено ${filled}`);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) main();
