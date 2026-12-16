// Межа блоку «торгівля по стакану» (стакан, плотності, драбина, скальп-бот, міні-графік) усередині Okavo Pilot.
// Логіка блоку — модулі src/js/0x-ob-*.js, інтерфейс — лише модулі з OB_UI нижче. Рушій ботів і сервер про нього не знають.
// Так блок можна пізніше винести в окремий застосунок, не чіпаючи ботів (рішення власника 16.12.2026).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');

const root = path.join(__dirname, '..');
const js = path.join(root, 'src', 'js');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const mods = fs.readdirSync(js).filter((f) => /^\d\d-.*\.js$/.test(f)).sort();
const OB = mods.filter((f) => /^0\d-ob-/.test(f));
// модулі інтерфейсу, яким дозволено звертатися до логіки стакану
const OB_UI = ['16-ladder.js', '16-manual.js', '16-minichart.js', '16-orderbook.js', '16-scwall-ui.js'];

// глобальні назви, які оголошує блок (лише верхній рівень): кандидати — function/const/let на початку рядка,
// а що вони справді глобальні, перевіряє виконання модулів в ізольованому контексті (typeof на верхньому рівні)
const vm = require('vm');
const src = OB.map((f) => fs.readFileSync(path.join(js, f), 'utf8')).join('\n');
const cand = new Set();
for (const m of src.matchAll(/^(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/gm)) cand.add(m[1]);
for (const m of src.matchAll(/^(?:const|let)\s+(.+)$/gm)) for (const p of m[1].matchAll(/(?:^|,)\s*([A-Za-z_$][\w$]*)\s*=/g)) cand.add(p[1]);
const ctx = vm.createContext({ Math, Date, JSON, Array, Object, Number, String, Set, Map, Infinity, NaN, isFinite });
const probe = [...cand].map((n) => `typeof ${n}!=='undefined'?'${n}':''`).join(',');
const names = new Set(vm.runInContext(src + `\n;[${probe}]`, ctx).filter(Boolean));
const uses = (text) => [...names].filter((n) => new RegExp(`(?<![\\w$.])${n.replace(/\$/g, '\\$')}(?![\\w$])`).test(text));

test('Блок стакану знайдено (тест справді щось перевіряє)', () => {
  assert.ok(OB.length >= 5, OB.join(', '));
  for (const n of ['obApply', 'scDecide', 'dnScore', 'ldRows', 'chZoom', 'scwPick']) assert.ok(names.has(n), n);
});

test('Рушій ботів (0x без -ob-) не звертається до логіки стакану', () => {
  const bad = mods.filter((f) => /^0\d-/.test(f) && !OB.includes(f)).map((f) => [f, uses(read('src/js/' + f))]).filter(([, u]) => u.length);
  assert.deepEqual(bad, []);
});

test('Серверний рушій (runner, Okavo AI) не містить логіки стакану', () => {
  for (const f of ['supabase/functions/runner/engine.js', 'supabase/functions/ai-assistant/engine.js']) {
    const s = read(f);
    assert.ok(!/0\d-ob-/.test(s.split('\n')[0]), f + ': заголовок перелічує модуль стакану');
    assert.deepEqual([...names].filter((n) => new RegExp(`^(?:function ${n}\\b|const ${n}\\b)`, 'm').test(s)), [], f);
  }
});

test('Серверні функції не звертаються до логіки стакану', () => {
  const dir = path.join(root, 'supabase', 'functions');
  const bad = [];
  for (const fn of fs.readdirSync(dir)) {
    const d = path.join(dir, fn);
    if (!fs.statSync(d).isDirectory()) continue;
    for (const f of fs.readdirSync(d)) {
      if (!/\.(js|ts|mjs)$/.test(f) || f === 'engine.js') continue;
      const u = uses(fs.readFileSync(path.join(d, f), 'utf8'));
      if (u.length) bad.push([fn + '/' + f, u]);
    }
  }
  assert.deepEqual(bad, []);
});

test('Інтерфейс звертається до логіки стакану лише з модулів блоку', () => {
  const bad = mods.filter((f) => !/^0\d-/.test(f) && !OB_UI.includes(f)).map((f) => [f, uses(read('src/js/' + f))]).filter(([, u]) => u.length);
  assert.deepEqual(bad, []);
  for (const f of OB_UI) assert.ok(mods.includes(f), 'немає модуля ' + f);
});
