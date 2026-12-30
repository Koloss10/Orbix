// Ризик портфеля (v50): денний VaR 95 % з кореляціями, без них, чиста ставка в BTC, пари без історії.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { loadEngine } = require('./load-engine');
const E = loadEngine();
const H = 36e5, T0 = Date.UTC(2026, 0, 5);
// детермінований «шум» ±1 %: пара A, пара B = A (повна кореляція), пара C — незалежна
const walk = (seed, n = 300) => { let x = seed, p = 100; const A = []; for (let i = 0; i < n; i++) { x = (x * 16807) % 2147483647; p *= 1 + ((x / 2147483647) - 0.5) * 0.02; A.push({ t: T0 + i * H, c: p }); } return A; };
const A = walk(7), C = walk(12345), S = { 'BTC/USDT': A, 'ETH/USDT': A.map((x) => ({ ...x })), 'XRP/USDT': C };
const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m}: ${a} vs ${b}`);

test('Повна кореляція: VaR дорівнює сумі окремих; Long + Short тієї ж пари — нуль', () => {
  const r = E.pfRisk([{ pair: 'BTC/USDT', v: 1000 }, { pair: 'ETH/USDT', v: 1000 }], S);
  near(r.var, r.sum, 1e-6, 'var = sum'); assert.ok(r.var > 0); near(r.cr[0].r, 1, 1e-9, 'кореляція 1');
  near(r.beta, 2000, 1e-6, 'дві позиції як 2000 у BTC');
  const h = E.pfRisk([{ pair: 'BTC/USDT', v: 1000 }, { pair: 'ETH/USDT', v: -1000 }], S);
  near(h.var, 0, 1e-6, 'хедж'); near(h.beta, 0, 1e-6, 'нуль ставки');
});

test('Незалежні пари: VaR менший за суму (диверсифікація)', () => {
  const r = E.pfRisk([{ pair: 'BTC/USDT', v: 1000 }, { pair: 'XRP/USDT', v: 1000 }], S);
  assert.ok(r.var < r.sum * 0.85, `${r.var} < ${r.sum}`); assert.ok(Math.abs(r.cr[0].r) < 0.3);
});

test('VaR однієї позиції = 1,645 × σ години × √24 × вартість', () => {
  const r = E.pfRisk([{ pair: 'XRP/USDT', v: 500 }], S), vol = r.pairs[0].vol;
  near(r.var, 1.645 * vol * 500, 1e-6, 'формула');
});

test('Пари без історії — у miss, без помилки', () => {
  const r = E.pfRisk([{ pair: 'NEW/USDT', v: 100 }], S);
  assert.equal(r.var, 0); assert.equal(JSON.stringify(r.miss), '["NEW/USDT"]');
});

test('Роки історії: перебираються лише останні свічки, результат той самий, що й на короткій', () => {
  let old = 0; const N = 26000, keep = 2000;
  const long = (seed) => walk(seed, N).map((x, i) => (i < N - keep ? { get t() { old++; return x.t; }, c: x.c } : x));
  const L = { 'BTC/USDT': long(7), 'XRP/USDT': long(12345) }, P = [{ pair: 'BTC/USDT', v: 1000 }, { pair: 'XRP/USDT', v: -700 }];
  const r = E.pfRisk(P, L);
  assert.equal(old, 0, 'старі свічки не читаються');
  const r2 = E.pfRisk(P, Object.fromEntries(Object.entries(L).map(([k, a]) => [k, a.slice(-1000)])));
  assert.equal(r.n, 720); near(r.var, r2.var, 1e-9, 'VaR'); near(r.beta, r2.beta, 1e-9, 'β');
});

test('Пропуски у свічках і пара з давно зупиненою історією: спільні години шукаються далі в минулому', () => {
  const X = walk(7, 5000), Y = walk(12345, 5000), P = [{ pair: 'ETH/USDT', v: 1000 }, { pair: 'XRP/USDT', v: 500 }];
  const gaps = Y.filter((x, i) => i < 3000 || i % 3 === 0);
  assert.equal(E.pfRisk(P, { 'ETH/USDT': X, 'XRP/USDT': gaps }).n, 720, 'пропуски');
  const r = E.pfRisk(P, { 'BTC/USDT': X, 'ETH/USDT': X, 'XRP/USDT': Y.slice(0, 2500) });
  assert.equal(r.n, 720, 'зупинена пара'); assert.ok(r.var > 0 && Number.isFinite(r.beta));
});
