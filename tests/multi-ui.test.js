// Один бот на кілька пар: розбір списку, перевірка форми, збереження в хмару (14-multibot.js)
'use strict';
const test = require('node:test'), assert = require('node:assert'), vm = require('vm');
const { modText } = require('../tools/modules');
const PAIRS = Object.fromEntries(['BTC', 'ETH', 'SOL', 'XRP'].map(k => [k + '/USDT', {}])), pj = v => JSON.parse(JSON.stringify(v));
function load(o = {}) {
  const el = () => ({ checked: false, value: '', closest: () => ({ insertAdjacentHTML() {} }), addEventListener() {}, setAttribute() {}, dataset: {} }), els = {}, need = [];
  const ctx = vm.createContext({ PAIRS, PS_MAX: 20, gridOn: g => !!+g.grd, listed: (p, ex) => !(ex === 'binance' && p === 'XRP/USDT'), $: s => (els[s] = els[s] || el()), $$: () => [], esc: s => s, tfl: t => t + ' год',
    dk: g => g.pair, ready: () => false, need: async k => { need.push(k); if (o.fail) throw new Error('мережа'); }, console });
  const eng = modText('06-multi.js').split('\n').filter(l => /^const ps(Of|On)=/.test(l)).join('\n');
  vm.runInContext(eng + '\n' + modText('14-multibot.js') + '\n;this.X={psParse,psCfg,psName,psBad,psSync,psWait,psLine}', ctx);
  return { ...ctx.X, need };
}
const L3 = ['BTC/USDT', 'ETH/USDT', 'SOL/USDT'];
test('список пар: коми, пробіли, регістр, повтори', () => {
  assert.deepEqual(pj(load().psParse(' eth, SOL/USDT; xrpusdt  eth')), ['ETH/USDT', 'SOL/USDT', 'XRP/USDT']);
});
test('перевірка форми', () => {
  const { psBad } = load();
  assert.equal(psBad({ pair: 'BTC/USDT' }, 'bybit'), ''); assert.equal(psBad({ _ps: L3 }, 'bybit'), '');
  assert.match(psBad({ _ps: ['BTC/USDT'] }, 'bybit'), /ще хоча б одну/); assert.match(psBad({ _ps: L3, grd: 1 }, 'bybit'), /Грід/);
  assert.match(psBad({ _ps: ['BTC/USDT', 'НЕМА/USDT'] }, 'bybit'), /НЕМА/); assert.match(psBad({ _ps: ['BTC/USDT', 'XRP/USDT'] }, 'binance'), /XRP/);
  assert.match(psBad({ _ps: Array.from({ length: 21 }, (_, i) => 'P' + i + '/USDT') }, 'bybit'), /до 20/);
});
test('у хмару йде основна пара, а не пара поточної угоди; звичайний бот без змін', () => {
  const { psCfg } = load(), x = { g: { pair: 'SOL/USDT', _ps: L3 } }, y = { g: { pair: 'ETH/USDT' } };
  assert.equal(psCfg(x).g.pair, 'BTC/USDT'); assert.equal(x.g.pair, 'SOL/USDT'); assert.equal(psCfg(y), y);
});
test('картка показує пару угоди зі стану сервера, після закриття — основну', async () => {
  const { psSync, psName, psWait } = load(), x = { g: { pair: 'BTC/USDT', _ps: L3, tf: 1 }, b: {} };
  await psSync(x, { pr: 'SOL/USDT', b: { pos: { q: 1 } } }); assert.equal(x.g.pair, 'SOL/USDT'); x.b.pos = {}; assert.equal(psName(x), 'SOL/USDT +2');
  await psSync(x, { pr: 'SOL/USDT', b: { pos: null }, xs: { amt: 1 } }); assert.equal(x.g.pair, 'SOL/USDT', 'позиція ще на біржі');
  await psSync(x, { pr: 'SOL/USDT', b: { pos: null }, pend: [] }); assert.equal(x.g.pair, 'BTC/USDT'); assert.match(psWait(x), /на 3 парах/);
});
test('звичайного бота стан сервера на іншу пару не переводить; без свічок пара не змінюється', async () => {
  const a = load(), x = { g: { pair: 'BTC/USDT' }, b: {} }; await a.psSync(x, { pr: 'SOL/USDT', b: { pos: {} } }); assert.equal(x.g.pair, 'BTC/USDT'); assert.equal(a.need.length, 0);
  const b = load({ fail: 1 }), y = { g: { pair: 'BTC/USDT', _ps: L3 }, b: {} }; await assert.rejects(b.psSync(y, { pr: 'SOL/USDT', b: { pos: {} } })); assert.equal(y.g.pair, 'BTC/USDT');
});
