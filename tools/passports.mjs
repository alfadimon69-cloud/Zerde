#!/usr/bin/env node
// Builds docs/passports.md — game passports (tasks LG-1, MA-1, ME-1, AT-1) straight from the code:
// team, category, levels, mode, tier boundaries, what changes per tier (content/ru.json) and the raw parameters (PARAMS).
// Run: node tools/passports.mjs   (also run by the build so the document never drifts from the games)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PARAMS, tierRanges, loadGames } from './tier-texts.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TEAM = { logic: 'LG', math: 'MA', memory: 'ME', attention: 'AT', words: 'CT' };

export async function passports() {
  const games = await loadGames();
  const ru = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/ru.json'), 'utf8'));
  let md = '# Паспорта игр\n\nСгенерировано `node tools/passports.mjs` из кода игр и `content/ru.json` — не править вручную.\n'
    + 'Границы ступеней — поле `tiers` в модуле игры; описания — `content/*.json → games.<id>.tiers`; параметры — `PARAMS` в `tools/tier-texts.mjs` (сверяются с генераторами тестом `tests/unit/tiers.test.mjs`).\n\n'
    + '| Игра | id | Команда | Уровни | Режим | Стартовый тест |\n|---|---|---|---|---|---|\n';
  for (const g of games) md += `| ${ru.games[g.id].name} | \`${g.id}\` | ${TEAM[g.team]} | 1–${g.max} | ${g.time ? `на время, ${g.time} с` : `${g.rounds} раунд.`}${g.dailyLv ? `, задача дня — ур. ${g.dailyLv}` : ''} | ${g.placement ? `с ур. ${g.placement.start}, ${g.placement.rounds} раунд.` : '—'} |\n`;
  for (const g of games) {
    md += `\n## ${ru.games[g.id].name} (\`${g.id}\`, ${TEAM[g.team]})\n\n${ru.games[g.id].rule}\n\n| Ступень | Уровни | Что на ступени | Параметры в начале ступени |\n|---|---|---|---|\n`;
    tierRanges(g).forEach(([a, b], i) => {
      const p = PARAMS[g.id](a);
      md += `| ${i + 1} · ${ru.tierNames[i]} | ${a}–${b} | ${ru.games[g.id].tiers[i]} | ${Object.entries(p).map(([k, v]) => `${k}=${typeof v === 'number' ? Math.round(v * 1000) / 1000 : v}`).join(', ')} |\n`;
    });
  }
  fs.writeFileSync(path.join(ROOT, 'docs/passports.md'), md);
  return games.length;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) passports().then(n => console.log(`docs/passports.md: ${n} игр`));
