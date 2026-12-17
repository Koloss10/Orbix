#!/usr/bin/env node
// Збирає orbix.html з модулів у src/: стилі, вбудована бібліотека графіків і код застосунку.
// Результат — один самодостатній HTML-файл (працює на GitHub Pages, офлайн і в перегляді файлів).
//   node tools/build.js          — зібрати orbix.html
//   node tools/build.js --check  — перевірити, що orbix.html збігається зі зборкою (для CI)
// Модулі коду застосунку (src/js/<тека>/NN-….js, див. tools/modules.js) підключаються в порядку назв файлів (01-…, 02-…, 10-…): це один спільний
// скрипт, тож пізніші модулі можуть використовувати функції та змінні попередніх.
'use strict';
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), src = path.join(root, 'src'), out = path.join(root, 'orbix.html');
const read = f => fs.readFileSync(path.join(src, f), 'utf8');
const { list } = require('./modules');

function build() {
  const tpl = read('orbix.template.html');
  const css = read('orbix.css');
  const vendor = read('vendor/lightweight-charts.standalone.production.js');
  const all = list(), txt = Object.fromEntries(all.map(m => [m.name, read(m.rel)])), mods = all.map(m => m.name);
  // рушій (01–06) — окремий скрипт #oxeng: його ж текст запускається у фоновому потоці (Web Worker) для важких розрахунків
  const engine = mods.filter(f => /^0\d-/.test(f)).map(f => txt[f]).join('');
  const app = mods.filter(f => !/^0\d-/.test(f)).map(f => txt[f]).join('');
  for (const [name, text] of [['vendor', vendor], ['engine', engine], ['app', app]])
    if (/<\/script/i.test(text)) throw new Error(`${name}: містить "</script", це зламає HTML`);
  const parts = { '/*@css*/': css, '/*@vendor*/': vendor, '/*@engine*/': engine, '/*@app*/': app };
  let html = tpl;
  for (const [k, v] of Object.entries(parts)) {
    if (html.split(k).length !== 2) throw new Error(`у шаблоні має бути рівно одна мітка ${k}`);
    html = html.replace(k, () => v);
  }
  return { html, mods };
}

// Серверні копії: торговий рушій (модулі 01–06) для Edge Function `runner` і спільні файли бірж.
// Торгівля по стакану (модулі 0x-ob-*: стакан, плотності, драбина, скальп, міні-графік) живе лише в браузері:
// сервер її не використовує, тож у серверний рушій вона не потрапляє (окремий блок, щоб потім легко винести в окремий застосунок).
// Рушій на сервері — той самий код, що й у браузері, тож результати ботів збігаються.
const ENGINE_EXPORTS = ['stcSig', 'ptGate', 'bxSig', 'bxFor', 'bxLive', 'bxOf', 'driftOf', 'DRIFT', 'setCorr', 'setPick', 'feeStat', 'ptSlice', 'ptTarget', 'ptOrders', 'ptRun', 'ptWeights', 'PT_DEF', 'labBt', 'labRng', 'labRand', 'labBench', 'labVerdict', 'setMx', 'pairOf', 'volF', 'regime', 'GridBot', 'mkBot', 'gridOn', 'gridLv', 'QMAX', 'Bot', 'entry', 'aggT', 'aggC', 'normG', 'tfMs', 'tfOff', 'DEF', 'rnd', 'lbT', 'lv', 'htfNeed', 'needOf', 'ocOn', 'mktDca', 'tpsOn', 'liqPx', 'ocAt', 'volAt', 'stepAt', 'ladder', 'OCI', 'reinvestFactor',
  // картки сигналів (runner/signal.js): ті самі індикатори й фільтри, що й у входах рушія
  'SIG', 'SGN', 'ema', 'rsi', 'bbands', 'cci', 'stoch', 'macdH', 'whale', 'liq', 'act', 'casc', 'htf', 'WHL'];
const OB_MOD = /^0\d-ob-/; // модулі торгівлі по стакану (лише браузер)
function generated() {
  const fn = path.join(root, 'supabase', 'functions'), sh = path.join(fn, '_shared');
  const engM = list().filter(m => /^0\d-/.test(m.name) && !OB_MOD.test(m.name)), eng = engM.map(m => m.name);
  const files = {
    [path.join(fn, 'runner', 'engine.js')]: '// ЗГЕНЕРОВАНО tools/build.js з src/js/' + eng.join(', ') + ' — не редагуйте вручну.\n' +
      '// Торговий рушій Okavo для сервера (той самий код, що й у браузері).\n' +
      engM.map(m => read(m.rel)).join('') + `\nexport { ${ENGINE_EXPORTS.join(', ')} };\n`,
  };
  for (const f of fs.readdirSync(sh)) for (const d of ['exchange', 'runner'])
    files[path.join(fn, d, f)] = fs.readFileSync(path.join(sh, f), 'utf8');
  // Okavo AI рахує ризики тією самою логікою, що й runner: копії risk.js і рушія (лише читання, торгівлю не зачіпає)
  files[path.join(fn, 'ai-assistant', 'engine.js')] = files[path.join(fn, 'runner', 'engine.js')];
  files[path.join(fn, 'ai-assistant', 'risk.js')] = '// ЗГЕНЕРОВАНО tools/build.js з supabase/functions/runner/risk.js — не редагуйте вручну.\n' +
    fs.readFileSync(path.join(fn, 'runner', 'risk.js'), 'utf8');
  return files;
}

const { html, mods } = build();
const gen = generated();
if (process.argv.includes('--check')) {
  const cur = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : '';
  if (cur !== html) { console.error('orbix.html не збігається зі зборкою з src/. Запустіть: node tools/build.js'); process.exit(1); }
  for (const [f, v] of Object.entries(gen))
    if (!fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== v) { console.error(`${path.relative(root, f)} застарів. Запустіть: node tools/build.js`); process.exit(1); }
  console.log(`orbix.html актуальний (${mods.length} модулів), серверні файли актуальні (${Object.keys(gen).length})`);
} else {
  fs.writeFileSync(out, html);
  for (const [f, v] of Object.entries(gen)) fs.writeFileSync(f, v);
  console.log(`orbix.html зібрано: ${mods.length} модулів, ${(Buffer.byteLength(html) / 1024).toFixed(0)} КБ; серверних файлів: ${Object.keys(gen).length}`);
}
