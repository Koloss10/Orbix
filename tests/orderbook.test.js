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

test('Скальп: Long при сильних покупцях і перекосі, Short — дзеркально, суперечливе — без входу', () => {
  const c = { dt: 0.3, it: 0.2, ww: 0, dir: 0, cd: 60, mh: 6, ml: 20, mls: 3 }, st = { pos: null, last: 0, n: [], dl: 0, ls: 0 }, now = 1e9;
  assert.equal(E.scDecide(c, { mid: 100, d1: 0.5, v1: 10, im: 0.3 }, st, now).d, 1);
  assert.equal(E.scDecide(c, { mid: 100, d1: -0.5, v1: 10, im: -0.3 }, st, now).d, -1);
  assert.equal(E.scDecide(c, { mid: 100, d1: 0.5, v1: 10, im: -0.3 }, st, now).d, 0, 'дельта й стакан розходяться');
  assert.equal(E.scDecide({ ...c, dir: -1 }, { mid: 100, d1: 0.5, v1: 10, im: 0.3 }, st, now).d, 0, 'лише Short');
  assert.equal(E.scDecide({ ...c, ww: 0.002 }, { mid: 100, d1: 0.5, v1: 10, im: 0.3, wb: 0.005 }, st, now).d, 0, 'стіна покупців задалеко');
  assert.equal(E.scDecide({ ...c, ww: 0.002 }, { mid: 100, d1: 0.5, v1: 10, im: 0.3, wb: 0.001 }, st, now).d, 1);
});

test('Скальп: блоки — позиція, пауза, ліміт за годину, збиток за добу, збиткові поспіль', () => {
  const c = { cd: 60, mh: 2, ml: 20, mls: 3 }, now = 1e9, S = (o) => ({ pos: null, last: 0, n: [], dl: 0, ls: 0, ...o });
  assert.equal(E.scBlock(c, S({ pos: { d: 1 } }), now), 'позиція відкрита');
  assert.equal(E.scBlock(c, S({ last: now - 30e3 }), now), 'пауза після угоди');
  assert.equal(E.scBlock(c, S({ n: [now - 1e3, now - 2e3] }), now), 'ліміт угод за годину');
  assert.equal(E.scBlock(c, S({ n: [now - 4e6, now - 5e6] }), now), '', 'старі входи не рахуються');
  assert.equal(E.scBlock(c, S({ dl: 20 }), now), 'ліміт збитку за добу');
  assert.equal(E.scBlock(c, S({ ls: 3 }), now), 'збиткові угоди поспіль');
});

test('Скальп: відстань до найближчих стін', () => {
  const V = { mid: 100 }, W = { b: [{ p: 99 }, { p: 99.5 }], a: [{ p: 101 }] }, r = E.scWalls(V, W);
  assert.ok(Math.abs(r.wb - 0.005) < 1e-12 && Math.abs(r.wa - 0.01) < 1e-12);
  assert.equal(E.scWalls(V, { b: [], a: [] }).wb, 0);
});
