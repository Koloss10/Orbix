// Потік ордерів (v48): дельта, CVD, фандинг і відкритий інтерес як гнучкі умови; ті самі дані в браузері й на сервері (setMx).
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { loadEngine } = require('./load-engine');
const E = loadEngine();
const H1 = 36e5, T0 = Date.UTC(2026, 0, 5);
const P = (id, p) => E.FI[id][4];

test('Дельта: з обсягом покупців (bv) — точна, без нього — оцінка за тілом свічки', () => {
  const B = [{ t: T0, o: 10, h: 11, l: 9, c: 10.5, v: 100, bv: 70 }, { t: T0 + H1, o: 10, h: 11, l: 9, c: 9.5, v: 100 }];
  const D = P('dlt')(B, { n: 1 });
  assert.equal(D[0], 40, '70 купили − 30 продали = 40 %');
  assert.equal(D[1], -25, 'без bv: (c−o)/(h−l) = −0,25');
});

test('CVD: накопичена дельта за n свічок у % від обсягу, ковзне вікно', () => {
  const B = [70, 70, 30, 30].map((bv, i) => ({ t: T0 + i * H1, o: 1, h: 1, l: 1, c: 1, v: 100, bv }));
  const C = P('cvd')(B, { n: 2 });
  assert.equal(JSON.stringify(C.map(x => Math.round(x))), "[40,40,0,-40]");
});

test('Фандинг і ВІ: значення на час свічки (без зазирання вперед), зміна ВІ за n свічок', () => {
  const B = [0, 1, 2, 3, 4, 5].map(i => ({ t: T0 + i * H1, o: 1, h: 1, l: 1, c: 1, v: 1 }));
  E.setMx('TST/USDT', [{ t: T0, r: 0.0001 }, { t: T0 + 3 * H1 + 1, r: -0.0002 }], [{ t: T0, v: 100 }, { t: T0 + 2 * H1, v: 110 }]);
  const g = { pair: 'TST/USDT@F', tf: 1 };
  const cs = [[{ a: { t: 'f', i: 'fr', tf: 0, p: [] }, op: '<', b: { t: 'n', v: 0 } }]];
  const out = E.csEval(B, g, cs, 1);
  assert.equal(JSON.stringify(out.slice(0, 6)), "[false,false,false,false,true,true]", 'новий фандинг діє лише зі свічки після його часу');
  const oi = [[{ a: { t: 'f', i: 'oi', tf: 0, p: [2] }, op: '>', b: { t: 'n', v: 5 } }]];
  const O = E.csEval(B, g, oi, 1);
  assert.equal(O[2], true, 'ВІ 100 → 110 за 2 свічки: +10 %'); assert.equal(O[5], false, 'далі ВІ не змінювався');
});

test('Без даних (спот, демо) фандинг і ВІ дають 0 — умова не спрацьовує хибно', () => {
  const B = [0, 1, 2].map(i => ({ t: T0 + i * H1, o: 1, h: 1, l: 1, c: 1, v: 1 }));
  const out = E.csEval(B, { pair: 'NONE/USDT', tf: 1 }, [[{ a: { t: 'f', i: 'oi', tf: 0, p: [1] }, op: '>', b: { t: 'n', v: 0 } }]], 1);
  assert.ok(out.every(x => !x));
});

test('Short: дзеркало умов дельти, CVD і фандингу змінює знак', () => {
  const cs = [[{ a: { t: 'f', i: 'fr', tf: 0, p: [] }, op: '<', b: { t: 'n', v: 0.005 } }, { a: { t: 'f', i: 'cvd', tf: 0, p: [24] }, op: '<', b: { t: 'n', v: -2 } }]];
  const m = E.csMirror(cs)[0];
  assert.equal(m[0].op, '>'); assert.equal(m[0].b.v, -0.005); assert.equal(m[1].op, '>'); assert.equal(m[1].b.v, 2);
});

test('Сервер: processBot передає фандинг і ВІ в рушій (setMx)', async () => {
  const core = await import('../supabase/functions/runner/core.js');
  const eng = await import('../supabase/functions/runner/engine.js');
  assert.equal(typeof eng.setMx, 'function');
  const src = require('fs').readFileSync(require('path').join(__dirname, '../supabase/functions/runner/core.js'), 'utf8');
  assert.match(src, /setMx\(pairOf\(g\.pair\), funding, oi\)/);
  assert.equal(typeof core.processBot, 'function');
});
