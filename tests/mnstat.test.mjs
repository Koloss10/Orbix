// Походження закритих угод: ручна, бот чи невідомо (exchange/mnstat.js) і читання історії за 7 днів
import test from 'node:test';
import assert from 'node:assert/strict';
import { manualTrades, samePositions } from '../supabase/functions/exchange/mnstat.js';

let T = 0;
const ex = (orderId, side, execQty, orderLinkId = '', o = {}) => ({ symbol: 'BTCUSDT', orderId, side, execQty: String(execQty), orderLinkId, execType: 'Trade', closedSize: '', execTime: String(++T), ...o });
const cl = (orderId, side = 'Sell', o = {}) => ({ symbol: 'BTCUSDT', orderId, side, closedSize: '1', avgEntryPrice: '100', avgExitPrice: '110', closedPnl: '9.8', openFee: '0.1', closeFee: '0.1', updatedTime: '5', ...o });
const run = (execs, closed, amt = 0) => manualTrades({ execs: [...execs].reverse(), closed, positions: amt ? [{ symbol: 'BTCUSDT', amt }] : [] });

test('Відкрито вручну — ручна, навіть якщо закрив стоп біржі; відкрив бот — пропускається', () => {
  const r = run([ex('open-1', 'Buy', 1, 'okmn1'), ex('close-1', 'Sell', 1), ex('open-2', 'Sell', 1, 'ox123-1'), ex('close-2', 'Buy', 1, 'okmn2')], [cl('close-1'), cl('close-2', 'Buy')]);
  assert.equal(r.bots, 1); assert.equal(r.rows.length, 1);
  assert.deepEqual(r.rows[0], { id: 'close-1', symbol: 'BTCUSDT', side: 'LONG', qty: 1, entry: 100, exit: 110, pnl: 9.8, fee: 0.2, origin: 'manual', t: 5 });
});

test('Невідомо: змішані мітки, ордер без мітки, початку позиції не видно, ордера немає в історії', () => {
  assert.equal(run([ex('open-1', 'Buy', 1, 'okmn1'), ex('open-2', 'Buy', 1, 'ox1'), ex('close-1', 'Sell', 2)], [cl('close-1')]).rows[0].origin, 'unknown');
  assert.equal(run([ex('open-1', 'Buy', 1, ''), ex('close-1', 'Sell', 1)], [cl('close-1')]).rows[0].origin, 'unknown');
  assert.equal(run([ex('open-2', 'Buy', 1, 'okmn2'), ex('close-1', 'Sell', 3)], [cl('close-1')]).rows[0].origin, 'unknown');
  assert.equal(run([], [cl('close-9')]).rows[0].origin, 'unknown');
});

test('Після виходу в нуль походження рахується заново; поточна позиція враховується', () => {
  const r = run([ex('close-0', 'Sell', 2), ex('open-1', 'Buy', 1, 'okmn1'), ex('close-1', 'Sell', 1), ex('open-2', 'Buy', 5, 'ox1')], [cl('close-0'), cl('close-1')], 5);
  assert.deepEqual(r.rows.map(x => x.origin), ['unknown', 'manual']);
});

test('Розворот одним ордером: стара частина — за старою міткою, нова — за новою', () => {
  const r = run([ex('open-1', 'Buy', 1, 'okmn1'), ex('flip-1', 'Sell', 3, 'ox1'), ex('close-2', 'Buy', 2)], [cl('flip-1'), cl('close-2', 'Buy')]);
  assert.deepEqual(r.rows.map(x => [x.id, x.origin]), [['flip-1', 'manual']]); assert.equal(r.bots, 1);
});

test('Дробові кількості й фінансування не ламають підрахунок; записи одного ордера складаються', () => {
  const r = run([ex('open-1', 'Buy', 0.1, 'okmn1'), ex('open-1', 'Buy', 0.2, 'okmn1'), ex('fund', 'Buy', 0.3, '', { execType: 'Funding' }), ex('close-1', 'Sell', 0.3), ex('open-2', 'Buy', 0.7, 'okmn3'), ex('close-2', 'Sell', 0.7)],
    [cl('close-1', 'Sell', { closedSize: '1' }), cl('close-1', 'Sell', { closedSize: '3', avgExitPrice: '120', closedPnl: '1' }), cl('close-2'), cl('set-xxx', 'Sell', { execType: 'SessionSettlePnL' })]);
  assert.equal(r.rows.length, 2); assert.ok(r.rows.every(x => x.origin === 'manual'));
  assert.equal(r.rows[0].qty, 4); assert.equal(r.rows[0].exit, 117.5); assert.ok(Math.abs(r.rows[0].pnl - 10.8) < 1e-9);
});

test('Комісія без полів біржі рахується з різниці; шорт — теж', () => {
  const o = { openFee: undefined, closeFee: undefined };
  assert.equal(run([], [cl('close-1', 'Sell', o)]).rows[0].fee, 0.2);
  assert.equal(run([], [cl('close-1', 'Buy', { ...o, avgExitPrice: '90' })]).rows[0].fee, 0.2);
});

test('Порівняння позицій не залежить від порядку', () => {
  const a = { symbol: 'A', amt: 1 }, b = { symbol: 'B', amt: -2 };
  assert.ok(samePositions([a, b], [b, a])); assert.ok(!samePositions([a], [{ ...a, amt: 2 }])); assert.ok(!samePositions([a], []));
});

const TS = !!process.features?.typescript;
test('Історія за тиждень: сторінки за курсором, межа сторінок, лише Demo', { skip: TS ? false : 'Node без type stripping' }, async () => {
  const X = await import('../supabase/functions/_shared/exchanges.ts'), real = globalThis.fetch, Q = [];
  let last = 3;
  globalThis.fetch = async u => { const U = new URL(u); Q.push(U); const n = Q.length; return { ok: true, status: 200, json: async () => ({ retCode: 0, result: { list: [{ n }], nextPageCursor: n < last ? 'c%3A' + n : '' } }) }; };
  try {
    const by = X.bybit('K', 'S'), r = await by.week('/v5/execution/list');
    assert.equal(r.list.length, 3); assert.equal(r.more, false);
    assert.ok(Q.every(u => u.origin === 'https://api-demo.bybit.com')); assert.match(Q[1].search, /cursor=c%3A1(&|$)/);
    assert.ok(+Q[0].searchParams.get('endTime') - +Q[0].searchParams.get('startTime') <= 7 * 864e5);
    Q.length = 0; last = 99;
    const m = await by.week('/v5/position/closed-pnl', 4); assert.equal(m.list.length, 4); assert.equal(m.more, true);
  } finally { globalThis.fetch = real; }
});
