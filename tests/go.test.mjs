// «Почати угоду зараз» (go, v53): команда ставить fl.go, рушій відкриває угоду без сигналу на першій новій свічці.
import test from 'node:test';
import assert from 'node:assert/strict';
import { botConfig, processBot } from '../supabase/functions/runner/core.js';
import { applyCommands } from '../supabase/functions/runner/commands.js';
const H = 36e5, T = Date.UTC(2026, 0, 5);
const C = (i) => ({ t: T + i * H, o: 100, h: 100.2, l: 99.8, c: 100, v: 1 });
const never = [[{ a: { t: 'f', i: 'c', tf: 0, p: [] }, op: '<', b: { t: 'n', v: 0 } }]]; // ціна < 0 — сигналу немає ніколи
const cfg = (o) => botConfig({ pair: 'ETH/USDT', tf: 1, d: 1, fut: 1, lev: 1, base: 10, orders: 3, step: 0.02, tp: 0.02, sl: 0, flx: 1, fe: never, ...o });

test('Без команди угода не відкривається; з go — відкривається на першій новій свічці', () => {
  const g = cfg(), hist = [...Array(30)].map((_, i) => C(i));
  const r0 = processBot({ g, state: null, candles: hist, now: T + 30 * H });
  const r1 = processBot({ g, state: r0.state, candles: [...hist, C(30)], now: T + 31 * H });
  assert.equal(r1.events.length, 0, 'сигналу немає');
  const a = applyCommands({ cmds: [{ id: 5, kind: 'go', created_at: new Date(T + 31 * H).toISOString() }], state: r1.state, g, botId: 'x', mirror: false, native: false, price: 100, now: T + 31 * H });
  assert.equal(a.results[0].status, 'done'); assert.equal(a.state.fl.go, 1);
  const r2 = processBot({ g, state: a.state, candles: [...hist, C(30), C(31)], now: T + 32 * H });
  assert.equal(r2.events[0] && r2.events[0].kind, 'open'); assert.equal(r2.goUsed, 1);
});

test('go для нейтрального бота бере напрям з amount; з відкритою угодою — пропуск; ліміт ризику не обходить', () => {
  const g = cfg({ d: 0 }), hist = [...Array(30)].map((_, i) => C(i)), now = T + 30 * H;
  const r0 = processBot({ g, state: null, candles: hist, now });
  const a = applyCommands({ cmds: [{ id: 6, kind: 'go', amount: -1, created_at: new Date(now).toISOString() }], state: r0.state, g, botId: 'x', mirror: false, native: false, price: 100, now });
  assert.equal(a.state.fl.go, -1);
  const blocked = processBot({ g, state: a.state, candles: [...hist, C(30)], now: now + H, entryOk: false });
  assert.equal(blocked.events.length, 0); assert.equal(blocked.goUsed, 0, 'ліміт ризику — угоди немає, команда чекає');
  const r = processBot({ g, state: a.state, candles: [...hist, C(30)], now: now + H });
  assert.equal(r.state.b.pos.d, -1, 'Short');
  const b = applyCommands({ cmds: [{ id: 7, kind: 'go', created_at: new Date(now).toISOString() }], state: r.state, g, botId: 'x', mirror: false, native: false, price: 100, now });
  assert.equal(b.results[0].status, 'skipped');
});

test('adopt: лише з біржею Bybit і без угоди моделі', () => {
  const g = cfg(), now = T + 31 * H, hist = [...Array(30)].map((_, i) => C(i));
  const r0 = processBot({ g, state: null, candles: hist, now });
  const cmd = [{ id: 9, kind: 'adopt', created_at: new Date(now).toISOString() }];
  assert.equal(applyCommands({ cmds: cmd, state: r0.state, g, botId: 'x', mirror: false, native: false, price: 100, now }).results[0].status, 'skipped');
  const a = applyCommands({ cmds: cmd, state: r0.state, g, botId: 'x', mirror: true, native: true, price: 100, now });
  assert.equal(a.results[0].status, 'done'); assert.equal(a.state.fl.adopt, 1);
});
