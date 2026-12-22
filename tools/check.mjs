#!/usr/bin/env node
// Static checks with no dependencies (teams PL, DS, QA). Run: node tools/check.mjs [--contrast]
// 1) syntax of all modules; 2) code rules; 3) contrast of design-token colour pairs (WCAG 2.1 AA).
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rel = f => path.relative(ROOT, f);
const problems = [];
const walk = (d, out = []) => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p, out); else out.push(p); } return out; };
const srcFiles = walk(path.join(ROOT, 'src')).filter(f => f.endsWith('.js'));

// 1. Syntax
for (const f of [...srcFiles, ...walk(path.join(ROOT, 'tools')).filter(f => f.endsWith('.mjs'))]) {
  try { execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' }); } catch (e) { problems.push(`${rel(f)}: синтаксис — ${String(e.stderr).split('\n').find(Boolean)}`); }
}

// 2. Code rules
for (const f of srcFiles) {
  if (f.includes('/content/')) continue;
  const s = fs.readFileSync(f, 'utf8'), r = rel(f);
  if (!/^\/\/ /.test(s)) problems.push(`${r}: первая строка — комментарий о назначении и команде`);
  if (/console\.log\(/.test(s)) problems.push(`${r}: console.log в коде приложения`);
  if (/\bdebugger\b/.test(s)) problems.push(`${r}: debugger`);
  if (/\beval\(|new Function\(/.test(s)) problems.push(`${r}: eval/new Function`);
  if (r.startsWith('src/games/') && /Math\.random|localStorage|fetch\(/.test(s)) problems.push(`${r}: игре запрещены Math.random, хранилище и сеть`);
  if (s.split('\n').length > 600) problems.push(`${r}: файл длиннее 600 строк — разделите`);
  // Code and comments are in English (team convention); user-facing texts live in content/*.json
  s.split('\n').forEach((line, i) => {
    const m = /(^|\s)(\/\/|\/\*)(.*)$/.exec(line);
    if (m && /[А-Яа-яЁёӘәІіҢңҒғҮүҰұҚқӨөҺһ]/.test(m[3]) && ((line.slice(0, m.index).match(/['"`]/g) || []).length % 2 === 0)) problems.push(`${r}:${i + 1}: комментарий не на английском`);
  });
}

// 3. Contrast (WCAG 2.1): normal text ≥ 4.5, large/bold text and UI components ≥ 3
const css = fs.readFileSync(path.join(ROOT, 'src/shared/tokens.css'), 'utf8');
// [light, dark]: values from :root, dark ones from the prefers-color-scheme:dark block (if overridden)
const tok = {};
const lightBlock = css.slice(0, css.indexOf('@media (prefers-color-scheme:dark)'));
const darkBlock = css.slice(css.indexOf('@media (prefers-color-scheme:dark)'));
for (const m of lightBlock.matchAll(/--([\w-]+):(#[0-9a-f]{6})/gi)) tok[m[1]] = [m[2], m[2]];
for (const m of darkBlock.split('/*')[0].matchAll(/--([\w-]+):(#[0-9a-f]{6})/gi)) if (tok[m[1]]) tok[m[1]][1] = m[2];
const lum = hex => { const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
export const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const col = (name, mode) => (name.startsWith('#') ? name : tok[name][mode]);
// [foreground, background, minimum, where it is used]
const PAIRS = [
  ['ink', 'bg', 4.5, 'основной текст'], ['ink', 'card', 4.5, 'текст на карточках'],
  ['mute', 'bg', 4.5, 'вторичный текст'], ['mute', 'card', 4.5, 'вторичный текст на карточках'],
  ['ok', 'bg', 4.5, '«Верно»'], ['bad', 'bg', 4.5, '«Ошибка», кнопки удаления'],
  ['#ffffff', 'acc-ink', 4.5, 'белый текст на коралловых кнопках'], ['#ffffff', 'ok-ink', 4.5, 'белый текст на зелёном'], ['#ffffff', 'bad-ink', 4.5, 'белый текст на красном'],
  ['#16172e', 'acc', 4.5, 'тёмный текст на коралловой «Тренировке дня»'], ['#ffffff', 'acc', 3, 'крупный белый заголовок на коралловом'],
  ...['mem', 'math', 'att', 'log', 'spd', 'wrd'].map(c => ['#ffffff', c + '-ink', 4.5, `белый текст на кнопках цвета ${c}`]),
  ...['mem', 'math', 'att', 'log', 'spd', 'wrd'].map(c => [c, 'bg', 3, `значки и полосы цвета ${c}`]),
  ['acc', 'bg', 3, 'акцентные элементы'], ['line', 'bg', 1.2, 'разделители (декор)'],
];
const report = [];
for (const [fg, bg, min, what] of PAIRS) for (const [mode, label] of [[0, 'светлая'], [1, 'тёмная']]) {
  if ((!fg.startsWith('#') && !tok[fg]) || !tok[bg]) { problems.push(`токен не найден: ${fg} / ${bg}`); continue; }
  const r = ratio(col(fg, mode), col(bg, mode));
  report.push(`${r >= min ? 'ok ' : 'FAIL'} ${r.toFixed(2).padStart(5)} ≥ ${min}  ${label.padEnd(7)} ${fg} на ${bg} — ${what}`);
  if (r < min) problems.push(`контраст ${fg} на ${bg} (${label}): ${r.toFixed(2)} < ${min} — ${what}`);
}

if (process.argv.includes('--contrast')) console.log(report.join('\n'));
if (problems.length) { console.error('Проблемы:\n- ' + problems.join('\n- ')); process.exit(1); }
console.log(`check: ок (${srcFiles.length} модулей, ${report.length} пар контраста)`);
