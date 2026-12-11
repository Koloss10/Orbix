// Ліміти кількості одночасних угод (v53): усього, Long і Short окремо.
import test from 'node:test';
import assert from 'node:assert/strict';
import { limitsOf, riskBlock } from '../supabase/functions/runner/risk.js';
const bot = (d, open, pd) => ({ g: { d, base: 10, lev: 1, orders: 1 }, state: { b: { pos: open ? { q: 1, cost: 10, ...(pd ? { d: pd } : {}) } : null, tr: [] } } });
const L = (o) => ({ ...limitsOf({ risk_max_pos: null, risk_max_total: null, risk_day_loss: null, ...o }) });

test('Усього угод: при досягненні ліміту — нова не відкривається', () => {
  const peers = [bot(1, 1), bot(-1, 1)];
  assert.equal(riskBlock({ limits: L({ risk_max_deals: 2 }), self: bot(1, 0), peers }).k, 'deals');
  assert.equal(riskBlock({ limits: L({ risk_max_deals: 3 }), self: bot(1, 0), peers }), null);
});

test('Окремо Long і Short; нейтральний бот рахується за напрямом угоди', () => {
  const peers = [bot(1, 1), bot(0, 1, 1), bot(-1, 1)];
  const lim = L({ risk_max_long: 2, risk_max_short: 2 });
  assert.equal(riskBlock({ limits: lim, self: bot(1, 0), peers }).k, 'side', 'вже 2 Long');
  assert.equal(riskBlock({ limits: lim, self: bot(-1, 0), peers }), null, 'Short — лише 1');
  assert.equal(riskBlock({ limits: lim, self: bot(0, 0), peers }), null, 'нейтральний — лише загальний ліміт');
});

test('Без нових колонок (старий профіль) — ліміти кількості вимкнено', () => {
  assert.equal(L({}).maxDeals, 0); assert.equal(riskBlock({ limits: L({}), self: bot(1, 0), peers: [bot(1, 1), bot(1, 1)] }), null);
});
