'use strict';
// Модулі коду застосунку лежать у тематичних теках src/js/<тека>/NN-назва.js (engine, orderbook, shell, bots, pilot, market, account).
// Порядок склеювання — за назвою файлу (NN-…), а не за текою: так збірка не залежить від того, в якій теці лежить файл.
// Назви файлів унікальні в усіх теках (перевіряє list()).
const fs = require('fs'), path = require('path');
const JS = path.join(__dirname, '..', 'src', 'js');

function list() {
  const out = [];
  for (const d of fs.readdirSync(JS, { withFileTypes: true })) {
    if (!d.isDirectory()) continue;
    for (const f of fs.readdirSync(path.join(JS, d.name)))
      if (/^\d\d-.*\.js$/.test(f)) out.push({ name: f, rel: 'js/' + d.name + '/' + f, file: path.join(JS, d.name, f) });
  }
  const seen = new Set();
  for (const m of out) { if (seen.has(m.name)) throw new Error(`модуль ${m.name} є в кількох теках src/js`); seen.add(m.name); }
  return out.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}

// Повний шлях модуля за назвою файлу (без теки): modFile('04-engine.js')
function modFile(name) {
  const m = list().find((x) => x.name === name);
  if (!m) throw new Error(`модуль ${name} не знайдено в src/js`);
  return m.file;
}
const modText = (name) => fs.readFileSync(modFile(name), 'utf8');

module.exports = { JS, list, modFile, modText };
