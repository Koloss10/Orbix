// «Факт проти бектесту» (19-server-bots.js, btFact): угоди моделі сервера з першого входу проти бектесту того ж періоду.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = fs.readFileSync(path.join(__dirname, '../src/js/19-server-bots.js'), 'utf8');
const i = src.indexOf('function btFact('), j = src.indexOf('\nfunction monBt(');
const ctx = vm.createContext({ tfMs: (tf) => tf * 36e5 });
vm.runInContext(src.slice(i, j) + ';this.btFact=btFact', ctx);
const H = 36e5, T0 = Date.UTC(2026, 10, 1);
const tr = (h, pnl) => ({ f: [{ t: T0 + h * H }], pnl });

test('Однакові угоди — повний збіг; бектестні угоди до першого входу сервера не рахуються', () => {
  const x = { g: { tf: 1 }, b: { tr: [tr(10, 5), tr(30, -2), tr(50, 4)] } };
  const R = { b: { tr: [tr(2, 9), tr(10, 5), tr(30, -2), tr(50, 4)] } };
  const r = ctx.btFact(x, R);
  assert.equal(r.n, 3); assert.equal(r.bn, 3); assert.equal(r.same, 3); assert.equal(r.match, 1);
  assert.equal(r.pnl, 7); assert.equal(r.bpnl, 7); assert.equal(r.w, 2);
});

test('Зсув на свічку — ще збіг; пропущені й зайві угоди знижують збіг', () => {
  const x = { g: { tf: 1 }, b: { tr: [tr(10, 5), tr(31, 1)] } };
  const R = { b: { tr: [tr(11, 5), tr(31, 1), tr(60, -3), tr(80, 2)] } };
  const r = ctx.btFact(x, R);
  assert.equal(r.same, 2); assert.equal(r.bn, 4); assert.equal(r.match, 0.5);
});

test('Без закритих угод — немає порівняння', () => {
  assert.equal(ctx.btFact({ g: { tf: 1 }, b: { tr: [] } }, { b: { tr: [tr(1, 1)] } }), null);
});
