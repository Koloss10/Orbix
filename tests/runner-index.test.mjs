// Увесь запуск runner/index.ts (без Deno) з підставною базою, ринком і біржею: бот на кілька пар від сигналу до ордерів.
import test from 'node:test';
import assert from 'node:assert/strict';
import { stripTypeScriptTypes } from 'node:module';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { botConfig } from '../supabase/functions/runner/core.js';
import { entry } from '../supabase/functions/runner/engine.js';

const H = 36e5, T0 = Date.UTC(2026, 0, 6), N = 420, DROP = 380, dir = new URL('../supabase/functions/runner/', import.meta.url);
const CFG = { pair: 'BTC/USDT', _ps: ['BTC/USDT', 'ETH/USDT', 'SOL/USDT'], tf: 1, d: 1, fut: 1, lev: 2, sg: ['rsi'], k: 1, rp: 14, rm: 30, orders: 3, base: 50, step: 0.01, mult: 1.3, tp: 0.008, sl: 0.06, _tn: true, _srv: true, _ex: 'bybit' };
const flat = (drop = -1) => { const o = []; let c = 100; for (let i = 0; i < N + 40; i++) { const p = c; c = drop >= 0 && i >= drop ? c * 0.99 : 100 * (1 + (i % 2 ? 0.001 : -0.001)); o.push({ t: T0 + i * H, o: p, h: Math.max(p, c), l: Math.min(p, c), c, v: 1 }); } return o; };
const dropped = flat(DROP), S = entry(dropped, botConfig(CFG)).findIndex((e, i) => i >= DROP && e), at = (i) => T0 + (i + 1) * H;

/* біржа: позиція на кожен символ, ордери з унікальним ідентифікатором */
function exchange() {
  const X = { pos: {}, orders: [], calls: [], pnl: [], fail: null, px: (s) => X.price[s] ?? 100, price: {} };
  const chk = (k) => { X.calls.push(k); if (X.fail && k.startsWith(X.fail)) throw new Error('timeout'); };
  const fill = (s, side, q, px) => { const sg = side === 'BUY' ? 1 : -1, p = X.pos[s]; if (!p) X.pos[s] = { symbol: s, amt: sg * q, entry: px, tp: 0, sl: 0, ts: 0 }; else { const a = p.amt + sg * q; if (Math.abs(a) < 1e-9) delete X.pos[s]; else p.amt = a; } };
  X.api = {
    native: true,
    async positions(s) { chk('positions:' + s); return X.pos[s] ? [{ ...X.pos[s], mark: X.px(s) }] : []; },
    async filt() { return { step: 0.001, minQty: 0.001, minN: 5, tick: 0.0001 }; },
    async mark(s) { return X.px(s); }, async leverage(s) { chk('leverage:' + s); },
    async market(s, side, q, ro, link) { chk('market:' + s + ':' + side); X.orders.push({ s, link, side, qty: q, price: X.px(s), status: 'Filled' }); fill(s, side, q, X.px(s)); return { id: 1, qty: q, price: X.px(s), link }; },
    async limit(s, side, q, price, link) { chk('limit:' + s); X.orders.push({ s, link, side, qty: q, price, status: 'New' }); return { id: 1, qty: q, price, link }; },
    async byLink(s, link) { const o = X.orders.find((x) => x.link === link); return o ? { id: 1, qty: o.qty, price: o.price, status: o.status, link } : null; },
    async openOrders(s) { return X.orders.filter((o) => o.s === s && o.status === 'New').map((o) => ({ link: o.link, side: o.side === 'BUY' ? 'Buy' : 'Sell', price: o.price, qty: o.qty })); },
    async cancel(s, link) { chk('cancel:' + s); const o = X.orders.find((x) => x.s === s && x.link === link); if (o) o.status = 'Cancelled'; },
    async tradingStop(s, { tp, sl, ts = 0 }) { chk('tradingStop:' + s); if (X.pos[s]) Object.assign(X.pos[s], { tp, sl, ts }); },
    async closedPnl(s, from) { return X.pnl.filter((x) => x.s === s && x.t >= from); },
  };
  return X;
}

/* база: таблиці в пам'яті, ланцюжки supabase-js, які використовує index.ts */
function database(tables) {
  const get = (r, k) => (k.includes('->>') ? String(r[k.split('->>')[0]]?.[k.split('->>')[1]]) : r[k]);
  const from = (name) => {
    const T = (tables[name] ??= []), f = [];
    let op = 'select', val = null;
    const q = {
      select() { return q; }, order() { return q; }, limit() { return q; }, or() { return q; },
      update(v) { op = 'update'; val = v; return q; }, insert(v) { op = 'insert'; val = v; return q; },
      eq(k, v) { f.push((r) => String(get(r, k)) === String(v)); return q; }, in(k, v) { f.push((r) => v.includes(get(r, k))); return q; },
      gte(k, v) { f.push((r) => r[k] >= v); return q; }, lt(k, v) { f.push((r) => r[k] < v); return q; },
      then(ok, no) {
        let data;
        if (op === 'insert') { T.push(JSON.parse(JSON.stringify(val))); data = [val]; }
        else { data = T.filter((r) => f.every((x) => x(r))); if (op === 'update') for (const r of data) Object.assign(r, JSON.parse(JSON.stringify(val))); }
        return Promise.resolve({ data: JSON.parse(JSON.stringify(data)), error: null }).then(ok, no);
      },
    };
    return q;
  };
  return { from, rpc: async (n) => ({ data: n === 'runner_check' ? true : n === 'ex_secret_for' ? { api_key: 'k', api_secret: 's' } : null, error: null }) };
}

async function world(bots, D, states = {}) {
  const tmp = await mkdtemp(join(tmpdir(), 'okavo-runner-')), X = exchange();
  const tables = { bots: bots.map((b) => ({ user_id: 'u', status: 'running', ...b })), bot_state: Object.entries(states).map(([id, state]) => ({ bot_id: id, user_id: 'u', state, updated_at: 'v0' })), bot_events: [], bot_commands: [] };
  const W = { X, tables, D, now: 0, stateOf: (id) => tables.bot_state.find((r) => r.bot_id === id)?.state, msgs: () => tables.bot_events.map((e) => e.message), handler: null };
  globalThis.__okavo = { createClient: () => database(tables), bybit: () => X.api, binance: () => X.api };
  let src = stripTypeScriptTypes(await readFile(new URL('index.ts', dir), 'utf8'));
  src = src.replace('import { createClient } from "npm:@supabase/supabase-js@2.45.4";', 'const { createClient } = globalThis.__okavo;')
    .replace('import { binance, bybit } from "./exchanges.ts";', 'const { binance, bybit } = globalThis.__okavo;')
    .replace(/from "\.\/([\w-]+\.js)"/g, (_m, f) => `from "${new URL(f, dir).href}"`);
  const file = join(tmp, 'index.mjs');
  await writeFile(file, src);
  const real = { now: Date.now, fetch: globalThis.fetch, Deno: globalThis.Deno };
  globalThis.Deno = { env: { get: () => 'x' }, serve: (h) => { W.handler = h; } };
  globalThis.fetch = async (u) => {
    const url = new URL(u), s = url.searchParams.get('symbol'), ok = (j) => ({ ok: true, status: 200, json: async () => j });
    if (!url.pathname.endsWith('/klines')) return ok(url.host.includes('bybit') ? {} : []);
    const cs = D[s]; if (!cs) return { ok: false, status: 400, json: async () => ({}) };
    return ok(cs.filter((c) => c.t <= W.now).slice(-(+url.searchParams.get('limit'))).map((c) => [c.t, c.o, c.h, c.l, c.c, c.v, 0, 0, 1, 0]));
  };
  Date.now = () => W.now;
  await import(pathToFileURL(file).href);
  W.run = async (now, body = {}) => { W.now = now; return (await W.handler(new Request('http://x', { method: 'POST', body: JSON.stringify(body), headers: { 'x-runner-secret': 's' } }))).json(); };
  W.end = async () => { Date.now = real.now; globalThis.fetch = real.fetch; globalThis.Deno = real.Deno; delete globalThis.__okavo; await rm(tmp, { recursive: true, force: true }); };
  return W;
}
const ID = '5dcac020-795d-450f-8a9e-fe9ca731dc22', ID2 = '1dcac020-795d-450f-8a9e-fe9ca731dc22';
const ready = () => ({ b: { pos: null, tr: [], cd: 0, cum: 0, nd: 0 }, pk: 0, dd: 0, lt: at(S - 1), fl: {} });
const price = (W, s, i) => { W.X.price[s] = W.D[s][i].c; };
const scene = async (fn, { bots, D, states } = {}) => {
  const W = await world(bots ?? [{ id: ID, config: CFG }], { BTCUSDT: flat(), ETHUSDT: flat(), SOLUSDT: dropped.slice(), ...D }, states ?? { [ID]: ready() });
  price(W, 'SOLUSDT', S); price(W, 'ETHUSDT', S); price(W, 'BTCUSDT', S);
  try { await fn(W); } finally { await W.end(); }
};
const markets = (W) => W.X.calls.filter((c) => c.startsWith('market:'));

test('Сигнал на SOL: ордери лише на SOL, захист стоїть, пара й власник записані', () => scene(async (W) => {
  await W.run(at(S) + 1000);
  const st = W.stateOf(ID);
  assert.deepEqual(markets(W), ['market:SOLUSDT:BUY']); assert.deepEqual(Object.keys(W.X.pos), ['SOLUSDT']);
  assert.ok(W.X.pos.SOLUSDT.sl > 0 && W.X.pos.SOLUSDT.tp > 0); assert.equal(W.X.orders.filter((o) => o.status === 'New').length, 2);
  assert.equal(st.pr, 'SOL/USDT'); assert.equal(st.prx, 1); assert.ok(st.xs.amt > 0); assert.equal(st.pend.length, 0);
  assert.ok(!W.msgs().some((m) => /error|Сервер:/.test(m)));
}));

test('Без сигналу біржу не чіпає; стан оновлюється', () => scene(async (W) => {
  await W.run(at(S) + 1000);
  assert.equal(W.X.calls.length, 0); assert.equal(W.stateOf(ID).lt, at(S));
}, { D: { SOLUSDT: flat() } }));

test('Поки угода на SOL, сигнал ETH не відкриває другу', () => scene(async (W) => {
  await W.run(at(S) + 1000);
  W.D.ETHUSDT = dropped;
  await W.run(at(S) + 3e5); await W.run(at(S + 1) + 1000);
  assert.deepEqual(Object.keys(W.X.pos), ['SOLUSDT']); assert.ok(!W.X.calls.some((c) => /ETHUSDT/.test(c)));
}));

test('Біржа закрила SOL (або ви закрили вручну) — угоду зараховано SOL, ордери зняті, далі ETH', () => scene(async (W) => {
  await W.run(at(S) + 1000); await W.run(at(S) + 3e5);
  const p = W.X.pos.SOLUSDT, t = at(S) + 4e5;
  delete W.X.pos.SOLUSDT; W.X.pnl.push({ s: 'SOLUSDT', id: 'c1', t, pnl: 1.5, q: p.amt, px: p.entry * 1.01 });
  await W.run(at(S) + 6e5);
  let st = W.stateOf(ID);
  assert.equal(st.b.pos, null); assert.equal(st.b.tr.length, 1); assert.equal(W.X.orders.filter((o) => o.status === 'New').length, 0);
  W.D.ETHUSDT = dropped; W.D.SOLUSDT = flat(); price(W, 'ETHUSDT', S + 3);
  await W.run(at(S) + 9e5); await W.run(at(S + 1) + 1000); await W.run(at(S + 2) + 1000); await W.run(at(S + 3) + 1000);
  st = W.stateOf(ID);
  assert.deepEqual(Object.keys(W.X.pos), ['ETHUSDT']); assert.equal(st.pr, 'ETH/USDT'); assert.equal(st.b.tr[0].pr, 'SOL/USDT');
  assert.equal(st.xr.l.length, 1, 'облік закриттів біржі зберігся');
  await W.run(at(S + 3) + 3e5);
  assert.ok(W.stateOf(ID).b.pos, 'стара угода SOL не закриває нову на ETH');
}));

test('Збій мережі на вході: дія лишається в черзі, бот не перестрибує на іншу пару, повтор без дубля', () => scene(async (W) => {
  W.X.fail = 'market:'; await W.run(at(S) + 1000);
  assert.equal(W.stateOf(ID).pend.length, 1); assert.equal(W.stateOf(ID).pr, 'SOL/USDT');
  W.D.ETHUSDT = dropped; W.X.fail = null; await W.run(at(S) + 3e5); await W.run(at(S) + 6e5);
  assert.deepEqual(Object.keys(W.X.pos), ['SOLUSDT']); assert.equal(W.X.orders.filter((o) => o.status === 'Filled').length, 1);
}));

test('На парі вже є позиція на рахунку — сигнал пропущено; біржа не відповіла — теж', () => scene(async (W) => {
  W.X.pos.SOLUSDT = { symbol: 'SOLUSDT', amt: 5, entry: 90, tp: 0, sl: 0, ts: 0 };
  await W.run(at(S) + 1000);
  assert.equal(markets(W).length, 0); assert.equal(W.X.pos.SOLUSDT.amt, 5); assert.ok(W.msgs().some((m) => /SOL\/USDT: сигнал входу пропущено — на рахунку вже є позиція/.test(m)));
  delete W.X.pos.SOLUSDT; W.X.fail = 'positions'; await W.run(at(S + 1) + 1000);
  assert.equal(markets(W).length, 0);
}));

const single = { ...CFG, pair: 'SOL/USDT', _ps: undefined };
test('Два боти на одній парі: угоду відкриває лише окремий бот цієї пари', () => scene(async (W) => {
  await W.run(at(S) + 1000);
  assert.equal(markets(W).length, 1); assert.equal(W.stateOf(ID2).prx, undefined); assert.ok(W.stateOf(ID).b.pos); assert.equal(W.stateOf(ID2).b.pos, null);
}, { bots: [{ id: ID, config: single }, { id: ID2, config: CFG }], states: { [ID]: ready(), [ID2]: ready() } }));

test('Два боти на кілька пар: другий не заходить на пару першого', () => scene(async (W) => {
  await W.run(at(S) + 1000);
  assert.equal(markets(W).length, 1);
  assert.equal([ID, ID2].filter((i) => W.stateOf(i).b.pos).length, 1);
}, { bots: [{ id: ID, config: CFG }, { id: ID2, config: CFG }], states: { [ID]: ready(), [ID2]: ready() } }));

test('Окремий бот, доданий під час угоди, не перехоплює позицію', () => scene(async (W) => {
  await W.run(at(S) + 1000);
  W.tables.bots.push({ id: ID2, user_id: 'u', status: 'running', config: single }); W.tables.bot_state.push({ bot_id: ID2, user_id: 'u', state: ready(), updated_at: 'v0' });
  await W.run(at(S) + 3e5);
  assert.equal(markets(W).length, 1); assert.equal(W.stateOf(ID).prx, 1);
}));

test('Кнопка «Закрити за ринком»: закривається SOL; адресний запуск нових угод не відкриває', () => scene(async (W) => {
  await W.run(at(S) + 1000);
  W.D.ETHUSDT = dropped;
  W.tables.bot_commands.push({ id: 1, bot_id: ID, kind: 'close', status: 'new', created_at: new Date(at(S) + 2000).toISOString() });
  await W.run(at(S) + 3000, { bot: ID });
  assert.deepEqual(W.X.pos, {}); assert.equal(W.stateOf(ID).b.pos, null); assert.deepEqual(markets(W), ['market:SOLUSDT:BUY', 'market:SOLUSDT:SELL']);
  assert.equal(W.tables.bot_commands[0].status, 'done');
}));

test('Пауза: на SOL зняті докупівлі, позиція зі стопом лишається', () => scene(async (W) => {
  await W.run(at(S) + 1000); W.tables.bots[0].status = 'paused'; await W.run(at(S) + 3e5);
  assert.equal(W.X.orders.filter((o) => o.status === 'New').length, 0); assert.ok(W.X.pos.SOLUSDT.sl > 0);
}));

test('Бот з однією парою працює, як раніше', () => scene(async (W) => {
  await W.run(at(S) + 1000);
  const st = W.stateOf(ID);
  assert.deepEqual(markets(W), ['market:SOLUSDT:BUY']); assert.equal(st.pr, undefined); assert.equal(st.prx, undefined); assert.ok(st.xs.amt > 0);
}, { bots: [{ id: ID, config: single }] }));
