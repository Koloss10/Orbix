// Модулі src/js у сторінці — спільна глобальна область (рушій #oxeng + інтерфейс): однакова назва const/let/class
// ламає весь інтерфейс («Identifier has already been declared»). Перевірка компіляцією склеєного коду, як у браузері.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), vm = require('vm');
test('Модулі разом компілюються без повторних глобальних назв', () => {
  const files = require('../tools/modules').list().filter((m) => m.name !== '15-ox-worker.js');
  const code = files.map((m) => fs.readFileSync(m.file, 'utf8')).join('\n;\n');
  assert.doesNotThrow(() => new vm.Script(code, { filename: 'orbix-modules.js' }));
});

// Однакові назви функцій компіляція не ловить: пізніше оголошення мовчки замінює раніше (так валідатор DCA
// колись підмінив перевірку сітки gridBad з рушія). Оголошення верхнього рівня в модулях починаються з початку рядка.
test('Функції верхнього рівня не оголошені двічі в різних модулях', () => {
  const seen = new Map(), dup = [];
  for (const m of require('../tools/modules').list())
    for (const [, name] of fs.readFileSync(m.file, 'utf8').matchAll(/^(?:async\s+)?function\s*\*?\s*([\w$]+)\s*\(/gm)) {
      if (seen.has(name)) dup.push(`${name}: ${seen.get(name)} і ${m.name}`);
      else seen.set(name, m.name);
    }
  assert.deepEqual(dup, []);
});
