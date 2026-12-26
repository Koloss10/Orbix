// Статистика ручної торгівлі на сторінці (07-ob-mstat.js)
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const E = require('./load-engine').loadEngine();
const now = new Date(2026, 11, 26, 15, 0).getTime(), H = 36e5;
const r = (id, h, pnl, x = {}) => ({ id, symbol: 'BTCUSDT', side: 'LONG', qty: 1, entry: 1, exit: 1, pnl, fee: 0.1, origin: 'manual', t: now - h * H, note: '', tag: '', ...x });

test('Періоди — календарні дні разом із сьогодні; «невідомо» лише на вимогу', () => {
  const L = [r('a', 1, 5), r('b', 14.9, 1), r('c', 15.1, -2), r('d', 24 * 6, 1), r('e', 24 * 7, 1), r('u', 2, 9, { origin: 'unknown' })];
  const ids = (d, u) => Array.from(E.msPick(L, now, d, u), x => x.id).join('');
  assert.equal(ids(1, 0), 'ab'); assert.equal(ids(7, 0), 'abcd'); assert.equal(ids(30, 0), 'abcde'); assert.equal(ids(1, 1), 'abu');
});

test('Підсумок: прибуток, частка виграшних, середні, комісії; порожньо — без ділення на нуль', () => {
  const S = E.msSum([r('a', 1, 6), r('b', 1, 2), r('c', 1, -3), r('d', 1, 0)]);
  assert.equal(S.pnl, 5); assert.equal(S.wr, 50); assert.equal(S.aw, 4); assert.equal(S.al, -3); assert.ok(Math.abs(S.fee - 0.4) < 1e-9);
  const Z = E.msSum([]); assert.equal(Z.wr, null); assert.equal(Z.aw, null); assert.equal(Z.al, null);
});

test('За парами — від найприбутковішої, за днями — від найновішого, за позначками — лише позначені', () => {
  const L = [r('a', 30, -1), r('b', 1, 2, { symbol: 'ETHUSDT', tag: 'plan' }), r('c', 2, 1, { tag: 'emo' })];
  assert.deepEqual(Array.from(E.msPairs(L), x => x.k), ['ETHUSDT', 'BTCUSDT']);
  assert.deepEqual(Array.from(E.msDays(L), x => x.n), [2, 1]);
  assert.deepEqual(Array.from(E.msTags(L), x => x.k), ['plan', 'emo']);
});

test('Рядок бази: числа з тексту, чужа позначка відкидається', () => {
  const x = E.msRow({ id: 1, symbol: 'BTCUSDT', side: 'SHORT', qty: '2', entry: '10.5', exit: '9', pnl: '3', fee: null, origin: 'x', closed_at: '2026-12-26T00:00:00Z', note: null, tag: 'zzz' });
  assert.equal(x.entry, 10.5); assert.equal(x.side, 'SHORT'); assert.equal(x.origin, 'unknown'); assert.equal(x.tag, ''); assert.equal(x.note, ''); assert.ok(x.t > 0);
});
