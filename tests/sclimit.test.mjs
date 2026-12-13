// Скальп-бот (v53): лімітний вхід з тейком і стопом — перевірка сторін і округлення за правилами біржі.
import test from 'node:test';
import assert from 'node:assert/strict';
import { scLimitCheck } from '../supabase/functions/exchange/sclimit.js';
const F = { tick: 0.1, step: 0.001, minQty: 0.001, minN: 5 };

test('Купівля: стоп нижче, тейк вище; ціни округлюються до тіку, кількість — вниз до кроку', () => {
  const r = scLimitCheck({ ...F, side: 'BUY', price: 60000.04, tp: 60120.06, sl: 59980.01, notional: 100 });
  assert.deepEqual(r, { price: 60000, tp: 60120.1, sl: 59980, qty: 0.001 });
});

test('Продаж дзеркально; помилкові сторони й далекі рівні відхиляються', () => {
  assert.equal(scLimitCheck({ ...F, side: 'SELL', price: 100, tp: 99, sl: 101, notional: 50 }).qty, 0.5);
  assert.equal(scLimitCheck({ ...F, side: 'BUY', price: 100, tp: 99, sl: 98, notional: 50 }).error, 'tp/sl on wrong side');
  assert.equal(scLimitCheck({ ...F, side: 'BUY', price: 100, tp: 130, sl: 98, notional: 50 }).error, 'tp/sl further than 20%');
  assert.match(scLimitCheck({ ...F, side: 'BUY', price: 60000, tp: 60100, sl: 59900, notional: 10 }).error, /order too small/);
  assert.equal(scLimitCheck({ ...F, side: 'X', price: 1, tp: 2, sl: 0.5, notional: 5 }).error, 'invalid side');
});
