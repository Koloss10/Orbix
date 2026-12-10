// Модулі src/js у сторінці — спільна глобальна область (рушій #oxeng + інтерфейс): однакова назва const/let/class
// ламає весь інтерфейс («Identifier has already been declared»). Перевірка компіляцією склеєного коду, як у браузері.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), vm = require('vm');
test('Модулі разом компілюються без повторних глобальних назв', () => {
  const dir = path.join(__dirname, '..', 'src', 'js');
  const files = fs.readdirSync(dir).filter((x) => /^\d\d-.*\.js$/.test(x) && x !== '15-ox-worker.js').sort();
  const code = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n;\n');
  assert.doesNotThrow(() => new vm.Script(code, { filename: 'orbix-modules.js' }));
});
