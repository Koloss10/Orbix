// Стакан і стрічка (v51): знімок і зміни Bybit, стіни, перекіс, дельта угод.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { loadEngine } = require('./load-engine');
const E = loadEngine();
const J = (x) => JSON.stringify(x);

test('Знімок і зміни: обсяг 0 прибирає рівень, u = 1 — новий повний знімок', () => {
  const B = E.obNew();
  E.obApply(B, { type: 'snapshot', data: { b: [['100', '1'], ['99', '2']], a: [['101', '3'], ['102', '4']], u: 5 } });
  E.obApply(B, { type: 'delta', data: { b: [['100', '0'], ['98', '5']], a: [['101', '7']], u: 6 } });
  let V = E.obView(B);
  assert.equal(J(V.bids), '[[99,2],[98,5]]'); assert.equal(J(V.asks), '[[101,7],[102,4]]'); assert.equal(V.mid, 100); assert.ok(Math.abs(V.spr - 0.02) < 1e-12);
  E.obApply(B, { type: 'delta', data: { b: [['50', '1']], a: [['60', '1']], u: 1 } });
  V = E.obView(B); assert.equal(J(V.bids), '[[50,1]]'); assert.equal(J(V.asks), '[[60,1]]');
});

test('Стіни: рівні від k × медіани; перекіс у межах ±pct', () => {
  const B = E.obNew();
  E.obApply(B, { type: 'snapshot', data: { b: [['100', '1'], ['99.9', '1'], ['99.8', '20']], a: [['100.2', '1'], ['100.3', '1'], ['105', '50']], u: 1 } });
  const V = E.obView(B), W = E.obWalls(V, 5);
  assert.equal(W.m, 1); assert.equal(J(W.b.map((x) => x.p)), '[99.8]'); assert.equal(J(W.a.map((x) => x.p)), '[105]');
  const im = E.obImb(V, 0.005); // 22 покупців проти 2 продавців (105 поза межею)
  assert.ok(Math.abs(im - 20 / 24) < 1e-12, String(im));
});

test('Стрічка: нові спереду, дельта лише за вікно, великі угоди', () => {
  const T = [], now = 1e6;
  E.tpAdd(T, [{ T: now - 120e3, S: 'Sell', v: '10', p: '1' }, { T: now - 30e3, S: 'Buy', v: '3', p: '1' }, { T: now - 10e3, S: 'Sell', v: '1', p: '1' }]);
  assert.equal(T[0].t, now - 10e3);
  const d = E.tpDelta(T, now, 6e4); assert.equal(d.d, 2); assert.equal(d.v, 4); assert.equal(d.r, 0.5);
  const d5 = E.tpDelta(T, now, 3e5); assert.equal(d5.d, -8);
  assert.equal(E.tpBig(T, 3).length, 1);
});
