'use strict';
// Перевірка коду Biome (лише пошук помилок, без форматування).
// Модулі src/js у сторінці — одна спільна глобальна область, тому перевіряємо їх склеєними,
// як у браузері: так видно повторні оголошення функцій між файлами й невизначені назви.
// Номери рядків у звіті переводяться назад у файл src/js і рядок у ньому.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { list } = require('./modules');

const ROOT = path.join(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'tmp');
const BIOME = '@biomejs/biome@2.6.11';

function bundles() {
  return [{ name: 'app.js', mods: list() }];
}

function writeBundle(b) {
  const map = [];
  let line = 1, code = '';
  for (const m of b.mods) {
    const t = fs.readFileSync(m.file, 'utf8') + '\n;\n';
    map.push({ from: line, rel: 'src/' + m.rel });
    code += t;
    line += t.split('\n').length - 1;
  }
  const file = path.join(OUT_DIR, b.name);
  fs.writeFileSync(file, code);
  return { file, map };
}

function locate(map, ln) {
  let hit = map[0];
  for (const m of map) if (m.from <= ln) hit = m;
  return `${hit.rel}:${ln - hit.from + 1}`;
}

function run() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const built = bundles().filter((b) => b.mods.length).map(writeBundle);
  let raw;
  try {
    raw = execFileSync('npx', ['--yes', BIOME, 'lint', '--reporter=json', '--max-diagnostics=none', ...built.map((b) => b.file)],
      { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (e) {
    raw = e.stdout; // Biome завершується з кодом 1, коли знаходить помилки
    if (!raw) throw e;
  }
  const report = JSON.parse(raw.slice(raw.indexOf('{')));
  const errors = report.diagnostics.filter((d) => d.severity === 'error');
  for (const d of errors) {
    const b = built.find((x) => path.resolve(ROOT, d.location.path) === x.file) || built[0];
    console.log(`${locate(b.map, d.location.start.line)}  ${d.category.split('/').pop()}: ${d.message}`);
  }
  console.log(errors.length ? `\nBiome: помилок — ${errors.length}` : 'Biome: помилок не знайдено');
  process.exit(errors.length ? 1 : 0);
}

run();
