// Плотності для скальп-бота (v53): пошук, трекер (справжня / підставна), час з'їдання, відскоки, групування, кластери.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { loadEngine } = require('./load-engine');
const E = loadEngine();
const O = { ...E.DN_DEF, min: 1000, k: 5, near: 0.01 };
const J = (x) => JSON.stringify(x);
// вигляд стакану: ціни 100 / 101, рівні по 1 монеті; стіна задається {p: q}
function view(walls = {}, mid = 100.5) {
  const bb = Math.floor(mid), ba = bb + 1, bids = [], asks = [];
  for (let i = 0; i < 20; i++) { const b = bb - i, a = ba + i; bids.push([b, walls[b] || 1]); asks.push([a, walls[a] || 1]); }
  return { bids, asks, bb, ba, mid: (bb + ba) / 2, spr: 0 };
}

test('Пошук: лише рівні, більші за мінімум у $ і в k разів за медіану', () => {
  const c = E.dnFind(view({ 95: 50, 104: 8 }), O);
  assert.equal(c.length, 1);
  assert.equal(c[0].p, 95); assert.equal(c[0].s, 1); assert.ok(c[0].x >= 40);
  assert.equal(E.dnFind(view({ 95: 50 }), { ...O, min: 1e6 }).length, 0);
});

test('Трекер: стоїть довго й її їдять — висока якість; зняли біля ціни — підставна', () => {
  const D = E.dnNew();
  E.dnTrack(D, view({ 99: 60 }), 0, O);
  const r = D.w.get('b99');
  assert.ok(r, 'плотність записана');
  E.dnTrades(D, [{ t: 50e3, s: -1, v: 20, p: 99 }]);
  E.dnTrack(D, view({ 99: 40 }), 60e3, O);
  assert.equal(r.eat, 20); assert.equal(r.cx, 0);
  const good = E.dnScore(r, 60e3, O);
  assert.ok(good.q > 0.6, 'якість ' + good.q);
  // друга плотність: ціна поруч, заявку зняли без угод
  const S = E.dnNew();
  E.dnTrack(S, view({ 100: 60 }), 0, O);
  const s = S.w.get('b100');
  E.dnTrack(S, view({ 100: 20 }), 5e3, O);
  assert.equal(s.cxn, 0, 'знято — лише після підтвердження на наступному кроці');
  E.dnTrack(S, view({ 100: 20 }), 5.25e3, O);
  assert.equal(s.cxn, 40);
  const bad = E.dnScore(s, 5e3, O);
  assert.equal(bad.tag, 'підставна?'); assert.ok(bad.q < good.q);
});

test('Трекер: зникла без угод — «зняли», ціна пройшла крізь — «пробили», далеко — «поза стаканом»', () => {
  const D = E.dnNew();
  E.dnTrack(D, view({ 97: 60 }), 0, O);
  E.dnTrack(D, view({}), 1e3, O);
  assert.equal(D.h[0].why, 'зняли');
  const B = E.dnNew();
  E.dnTrack(B, view({ 100: 60 }), 0, O);
  E.dnTrades(B, [{ t: 1, s: -1, v: 60, p: 100 }]);
  E.dnTrack(B, view({}, 98.5), 2e3, O);
  assert.equal(B.h[0].why, 'пробили');
  const F = E.dnNew();
  E.dnTrack(F, view({ 90: 60 }), 0, O);
  E.dnTrack(F, view({}, 130.5), 1e3, O);
  assert.equal(F.h[0].why, 'поза стаканом'); assert.equal(F.h[0].cx, 0);
});

test('Переставили: схожа плотність на іншій ціні одразу після зняття', () => {
  const D = E.dnNew();
  E.dnTrack(D, view({ 97: 60 }), 0, O);
  E.dnTrack(D, view({ 96: 58 }), 1e3, O);
  assert.equal(D.w.get('b96').mv, 1);
});

test('Відскок і пробій після дотику йдуть у статистику пари', () => {
  const D = E.dnNew(), o = { ...O, touch: 0.006, bnc: 0.015 };
  E.dnTrack(D, view({ 100: 60 }), 0, o);          // ціна 100,5 — у межах дотику
  E.dnTrack(D, view({ 100: 60 }, 102.5), 1e3, o); // відійшла на 2,5 %
  assert.equal(D.st.bn, 1);
  E.dnTrack(D, view({ 100: 60 }), 2e3, o);
  E.dnTrack(D, view({}, 98.5), 3e3, o);
  assert.equal(D.st.br, 1);
  assert.equal(E.dnBounce(D, 2), 0.5); assert.equal(E.dnBounce(D, 3), null);
});

test('Час з\'їдання: обсяг / швидкість угод у бік плотності', () => {
  const r = { s: 1, q: 30 }, T = [{ t: 59e3, s: -1, v: 30, p: 99 }, { t: 58e3, s: 1, v: 100, p: 99 }, { t: 30e3, s: -1, v: 30, p: 99 }];
  assert.equal(E.dnEta(r, T, 60e3), 30); // 60 продано за 60 с → 1/с
  assert.equal(E.dnEta(r, [], 60e3), Infinity);
});

test('Крок і групування: покупці вниз, продавці вгору, обсяги складаються', () => {
  const V = { bids: [[100.3, 1], [100.2, 2], [99.9, 3]], asks: [[100.4, 1], [100.6, 2]] };
  assert.equal(E.obTick(V), 0.1);
  assert.equal(J(E.obGroup(V.bids, 0.5, false)), '[[100,3],[99.5,3]]');
  assert.equal(J(E.obGroup(V.asks, 0.5, true)), '[[100.5,1],[101,2]]');
});

test('Кластери: купівлі й продажі по рядках за вікно; стара стрічка обрізається', () => {
  const L = [];
  E.tlAdd(L, [{ T: 1000, S: 'Buy', v: '2', p: '100.04' }, { T: 2000, S: 'Sell', v: '1', p: '99.96' }, { T: 3000, S: 'Buy', v: '5', p: '101' }], 3000);
  const C = E.clBuild(L, 3000, 5000, 0.1);
  assert.equal(J(C.get(100)), '{"b":2,"s":1}'); assert.equal(J(C.get(101)), '{"b":5,"s":0}');
  assert.equal(E.clBuild(L, 3000, 900, 0.1).has(100), false);
  E.tlAdd(L, [], 2e6, 9e5);
  assert.equal(L.length, 0);
});

test('Запізнілі угоди не рахуються як зняття; знята й поставлена на ту саму ціну плотність пам\'ятає минуле', () => {
  const D = E.dnNew();
  E.dnTrack(D, view({ 100: 60 }), 0, O);
  E.dnTrack(D, view({ 100: 30 }), 1e3, O);                 // стакан оновився раніше
  E.dnTrades(D, [{ t: 1.1e3, s: -1, v: 30, p: 100 }]);      // угода прийшла слідом
  E.dnTrack(D, view({ 100: 30 }), 1.25e3, O);
  const r = D.w.get('b100');
  assert.equal(r.cx, 0); assert.equal(r.eat, 30);
  const S = E.dnNew();
  E.dnTrack(S, view({ 100: 60 }), 0, O);
  E.dnTrack(S, view({}), 1e3, O);                           // зняли
  E.dnTrack(S, view({ 100: 60 }), 2e3, O);                  // поставили знову
  const n = S.w.get('b100');
  assert.equal(n.cxn, 59); assert.ok(n.mv >= 1); // лишився звичайний рівень 1
  assert.equal(E.dnScore(n, 2e3, O).tag, 'підставна?');
});
