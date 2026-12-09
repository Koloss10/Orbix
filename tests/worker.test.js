// Фоновий потік (Web Worker) для Orbix Pilot і топу: рушій у зборці — окремий скрипт #oxeng, обробник повідомлень (OXGLUE)
// рахує підбір і повертає результат; головний потік не блокується.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..'), html = fs.readFileSync(path.join(root, 'orbix.html'), 'utf8');
const eng = html.match(/<script id="oxeng">([\s\S]*?)<\/script>/)[1];
const glue = fs.readFileSync(path.join(root, 'src/js/15-ox-worker.js'), 'utf8').match(/const OXGLUE=`([\s\S]*?)`;/)[1];
function worker() {
  const out = [], self = { postMessage: (m) => out.push(m) };
  const ctx = vm.createContext({ self, console, Math, Date, JSON, Array, Object, Number, String, Set, Map, Promise, Proxy, isFinite, Infinity, NaN, setTimeout, clearTimeout, fetch: undefined, indexedDB: undefined });
  vm.runInContext(eng + glue + ';self.__E={MD,DT,DEF};', ctx);
  return { self, out, E: ctx.self.__E };
}

test('Зборка: рушій (01–06) — окремий скрипт перед кодом застосунку, без дублювання', () => {
  assert.ok(html.indexOf('<script id="oxeng">') < html.lastIndexOf('<script>'));
  assert.match(eng, /class GridBot/); assert.match(eng, /function amCands/);
  assert.doesNotMatch(eng, /function awRun/, 'інтерфейс у потік не потрапляє');
});

test('Потік: підбір Pilot повертає варіанти, звіт і лічильник; помилка — повідомлення з err', () => {
  const w = worker(); w.E.MD.mode = 'demo';
  w.self.onmessage({ data: { id: 1, op: 'pilot', a: { c: { pair: 'BTC/USDT', ex: 'Binance', amt: 1000, per: 2400, tf: 1, dr: 0, fut: 1, lev: 0, nf: 0 } }, md: { mode: 'demo' }, dt: {}, pr: {} } });
  const m = w.out.find((x) => x.id === 1 && (x.r || x.err));
  assert.ok(m && m.r, m && m.err); assert.ok(m.r.list.length >= 1); assert.ok(m.r.scr.length > 0); assert.ok(m.r.nev > 0);
  w.self.onmessage({ data: { id: 2, op: 'nope', a: {}, md: {}, dt: {}, pr: {} } });
  assert.match(w.out.find((x) => x.id === 2).err, /невідома дія/);
});

test('Потік: «Підібрати самостійно» шле прогрес до результату', () => {
  const w = worker(); w.E.MD.mode = 'demo';
  w.self.onmessage({ data: { id: 3, op: 'pilot', a: { c: { pair: 'ETH/USDT', ex: 'Binance', amt: 1000, per: 1500, tf: 1, dr: 1, fut: 1, lev: 0, nf: -2 } }, md: { mode: 'demo' }, dt: {}, pr: {} } });
  const prog = w.out.filter((x) => x.prog), fin = w.out.find((x) => x.r || x.err);
  assert.ok(prog.length >= 2); assert.ok(fin && fin.r, fin && fin.err);
});
