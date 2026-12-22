// Сборщик: поддерживаемый синтаксис, понятные ошибки, итоговые файлы (команда PL)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { bundle, ROOT } from '../../tools/build.mjs';

function tmpProject(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zb-'));
  for (const [f, s] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), s); }
  return dir;
}

test('бандл исполняется и связывает все формы импорта/экспорта', () => {
  const dir = tmpProject({
    'a.js': "import { x, y as z } from './b.js';\nimport * as B from './b.js';\nimport d from './c.js';\nglobalThis.__out = [x, z, B.x, d(), B.k];\n",
    'b.js': "export const x = 1;\nexport function y() { return 2; }\nconst k = 3;\nexport { k };\n",
    'c.js': "export default function () { return 'd'; }\n",
  });
  const rel = path.relative(ROOT, path.join(dir, 'a.js'));
  const { code } = bundle(rel);
  new Function(code)();
  const out = globalThis.__out; assert.equal(out[0], 1); assert.equal(out[1](), 2); assert.equal(out[2], 1); assert.equal(out[3], 'd'); assert.equal(out[4], 3);
});

test('понятные ошибки: export let, внешний пакет, цикл', () => {
  const rel = (dir, f) => path.relative(ROOT, path.join(dir, f));
  let d = tmpProject({ 'a.js': 'export let v = 1;\n' });
  assert.throws(() => bundle(rel(d, 'a.js')), /export let v/);
  d = tmpProject({ 'a.js': "import x from 'lodash';\n" });
  assert.throws(() => bundle(rel(d, 'a.js')), /только относительные/);
  d = tmpProject({ 'a.js': "import { b } from './b.js';\nexport const a = 1;\n", 'b.js': "import { a } from './a.js';\nexport const b = 2;\n" });
  assert.throws(() => bundle(rel(d, 'a.js')), /Циклический/);
});

test('собранное приложение: без модулей, без внешних скриптов, с версией', () => {
  const html = fs.readFileSync(path.join(ROOT, 'dist/zerde.html'), 'utf8');
  assert.ok(!/<script type="module"/.test(html));
  assert.ok(!/<script[^>]+src=/.test(html), 'нет внешних скриптов');
  assert.ok(!html.includes('__BUILD__'));
  assert.ok(!/<link rel="stylesheet" href="src\//.test(html), 'стили встроены');
  const site = fs.readFileSync(path.join(ROOT, 'dist/site/index.html'), 'utf8');
  assert.match(site, /manifest\.webmanifest/); assert.match(site, /serviceWorker/);
  const sw = fs.readFileSync(path.join(ROOT, 'dist/site/sw.js'), 'utf8');
  assert.ok(!sw.includes('__VERSION__'));
  const man = JSON.parse(fs.readFileSync(path.join(ROOT, 'dist/site/manifest.webmanifest'), 'utf8'));
  for (const ic of man.icons) assert.ok(fs.existsSync(path.join(ROOT, 'dist/site', ic.src)), ic.src);
});
