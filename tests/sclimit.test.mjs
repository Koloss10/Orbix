// Скальп-бот (v53): лімітний вхід з тейком і стопом — перевірка сторін і округлення за правилами біржі.
import test from 'node:test';
import assert from 'node:assert/strict';
import { scLimitCheck, mnLimitCheck, mnStopCheck } from '../supabase/functions/exchange/sclimit.js';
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

test('Ручна лімітка: тейк і стоп необов\'язкові, ціна не далі 10 % від ринку', () => {
  assert.deepEqual(mnLimitCheck({ ...F, side: 'BUY', price: 99.94, notional: 50, mark: 100 }), { price: 99.9, tp: 0, sl: 0, qty: 0.5 });
  assert.deepEqual(mnLimitCheck({ ...F, side: 'SELL', price: 101, tp: 100, sl: 0, notional: 50, mark: 100 }).tp, 100);
  assert.equal(mnLimitCheck({ ...F, side: 'BUY', price: 85, notional: 50, mark: 100 }).error, 'price further than 10% from market');
  assert.equal(mnLimitCheck({ ...F, side: 'BUY', price: 100, sl: 101, notional: 50, mark: 100 }).error, 'tp/sl on wrong side');
  assert.equal(mnLimitCheck({ ...F, side: 'BUY', price: 100, notional: 50, mark: 0 }).error, 'price further than 10% from market');
  assert.match(mnLimitCheck({ ...F, side: 'SELL', price: 100, notional: 1, mark: 100 }).error, /order too small/);
});

test('TP/SL позиції: сторона відносно ринку, 0 прибирає, далекі відхиляються', () => {
  assert.deepEqual(mnStopCheck({ side: 'BUY', tp: 101.04, sl: 99, tick: 0.1, mark: 100 }), { tp: 101, sl: 99 });
  assert.deepEqual(mnStopCheck({ side: 'SELL', tp: 0, sl: 101, tick: 0.1, mark: 100 }), { tp: 0, sl: 101 });
  assert.equal(mnStopCheck({ side: 'BUY', sl: 100.5, mark: 100 }).error, 'tp/sl on wrong side of market');
  assert.equal(mnStopCheck({ side: 'BUY', tp: 200, mark: 100 }).error, 'tp/sl further than 50%');
  assert.equal(mnStopCheck({ side: '', tp: 1, mark: 100 }).error, 'no position');
});
