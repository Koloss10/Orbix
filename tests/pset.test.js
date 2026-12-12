const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine } = require('./load-engine');
const E = loadEngine();
const H = 36e5, ser = (f) => [...Array(300)].map((_, i) => ({ t: i * H, c: 100 * Math.exp(f(i)) }));

test('setCorr: однаковий рух ≈ 1, незалежний ≈ 0, мало точок — 0', () => {
  const a = ser((i) => 0.01 * Math.sin(i * 0.7) + 0.003 * Math.cos(i * 2.3)), b = ser((i) => 0.012 * Math.sin(i * 0.7) + 0.0036 * Math.cos(i * 2.3)), c = ser((i) => 0.01 * Math.sin(i * 1.91));
  assert.ok(E.setCorr(a, b) > 0.99); assert.ok(Math.abs(E.setCorr(a, c)) < 0.3); assert.equal(E.setCorr(a.slice(0, 10), b.slice(0, 10)), 0);
});
test('setPick: слабкі й двійники відкидаються, частка ∝ 1/ризик, f зберігає суму', () => {
  const a = ser((i) => 0.01 * Math.sin(i * 0.7)), b = ser((i) => 0.0101 * Math.sin(i * 0.7)), c = ser((i) => 0.01 * Math.sin(i * 1.91)), d = ser((i) => 0.01 * Math.cos(i * 0.37));
  const r = E.setPick([
    { p: 'A', sc: 5, risk: 0.2, roi: 4, cl: a }, { p: 'B', sc: 3, risk: 0.1, roi: 9, cl: b },
    { p: 'C', sc: 4, risk: 0.4, roi: -2, cl: c }, { p: 'D', sc: 9, risk: 0.2, roi: 1, cl: d, weak: true }]);
  assert.equal(JSON.stringify(r.keep.map((x) => x.p)), JSON.stringify(['A', 'C']));
  assert.equal(JSON.stringify(r.drop.map((x) => x.p).sort()), JSON.stringify(['B', 'D']));
  assert.ok(Math.abs(r.keep[0].w - 2 / 3) < 1e-12 && Math.abs(r.keep[1].w - 1 / 3) < 1e-12);
  assert.ok(Math.abs(r.keep.reduce((s, x) => s + x.f, 0) - 4) < 1e-9, 'сума часток × N = N (вся сума розподілена)');
  assert.ok(Math.abs(r.roi - (2 / 3 * 4 + 1 / 3 * -2)) < 1e-12);
});

test('driftOf: до 14 днів — na; мінус і низький вінрейт — warn; тиша замість очікуваних угод — warn; норма — ok', () => {
  const D = 864e5, now = 100 * D, bx = E.bxOf({ pnl: 30, wr: 70, n: 20 }, 30, 1);
  assert.equal(bx.pd, 1); assert.equal(bx.wr, 70); assert.ok(Math.abs(bx.tw - 20 / 30 * 7) < 0.01);
  assert.equal(E.driftOf(bx, [], now - 10 * D, now).st, 'na');
  const bad = [...Array(6)].map((_, i) => ({ ts: now - (i + 1) * D, pnl: i < 2 ? 1 : -2 }));
  const w = E.driftOf(bx, bad, now - 30 * D, now); assert.equal(w.st, 'warn'); assert.equal(w.n, 6); assert.ok(w.why.includes('вінрейт 33 %'));
  assert.equal(E.driftOf(bx, [], now - 30 * D, now).st, 'warn');
  const good = [...Array(6)].map((_, i) => ({ ts: now - (i + 1) * D, pnl: i < 4 ? 2 : -1 }));
  assert.equal(E.driftOf(bx, good, now - 30 * D, now).st, 'ok');
  assert.equal(E.driftOf(bx, bad.map((t) => ({ ...t, ts: t.ts - 40 * D })), now - 90 * D, now).st, 'warn', 'старі угоди поза вікном 21 дня не рахуються → тиша');
  assert.equal(E.driftOf(null, bad, 0, now).st, 'na');
});

test('bxSig/bxLive: зміна суми не скидає очікування, зміна налаштувань — скидає', () => {
  const g = { pair: 'BTC/USDT', tp: 0.02, sl: 0.1, base: 10 }, g1 = { ...g, _bx: { pd: 1, wr: 60, tw: 3, k: E.bxSig(g) } };
  assert.ok(E.bxLive(g1)); assert.ok(E.bxLive({ ...g1, base: 50, _sp: [1] })); assert.equal(E.bxLive({ ...g1, tp: 0.03 }), null); assert.equal(E.bxLive(g), null);
});
