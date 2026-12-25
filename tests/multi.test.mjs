// Один бот на кілька пар (runner/multi.js): вибір пари, одна угода за раз, власник пари на біржі, перехід між парами.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { botConfig, processBot } from '../supabase/functions/runner/core.js';
import { entry } from '../supabase/functions/runner/engine.js';
import { freshDeal, holds, inDeal, isMulti, MULTI_MAX, pairsOf, processMulti } from '../supabase/functions/runner/multi.js';
import { handleBot, owners } from '../supabase/functions/runner/mirror.js';
import { weekReport } from '../supabase/functions/runner/report.js';

const H = 36e5, T0 = Date.UTC(2026, 0, 5), N = 300;
const PS = ['BTC/USDT', 'ETH/USDT', 'SOL/USDT'];
const g = botConfig({ pair: PS[0], tf: 1, d: 1, fut: 1, lev: 2, sg: ['rsi'], k: 1, rp: 14, rm: 30, orders: 3, base: 20, step: 0.01, mult: 1.3, tp: 0.008, sl: 0.06 });
/* рівна пила без сигналу RSI; drop — індекс свічки, з якої починається обвал (сигнал входу) */
function flat(n = N, drop = -1, px = 100) {
  const o = []; let c = px;
  for (let i = 0; i < n; i++) { const p = c; c = drop >= 0 && i >= drop ? c * 0.99 : px * (1 + (i % 2 ? 0.001 : -0.001)); o.push({ t: T0 + i * H, o: p, h: Math.max(p, c), l: Math.min(p, c), c, v: 1 }); }
  return o;
}
const firstSig = (cs, from = 200) => { const e = entry(cs, g); for (let i = from; i < cs.length; i++) if (e[i]) return i; return -1; };
const loader = (D, calls = []) => async (p) => { calls.push(p); if (!D[p]) throw new Error('немає даних'); return { candles: D[p], funding: null, oi: null, src: 't' }; };
const st0 = (lt) => ({ b: { pos: null, tr: [], cd: 0, cum: 0, nd: 0 }, pk: 0, dd: 0, lt });
const at = (i) => T0 + (i + 1) * H; // час закриття свічки i
const run = (o) => processMulti({ g, pairs: PS, load: loader(o.D, o.calls), ...o });
const DROP = 250, dropped = flat(N, DROP), S = firstSig(dropped);

test('Дані тесту: сигнал є лише після обвалу', () => { assert.ok(S >= DROP); assert.equal(firstSig(flat()), -1); });

test('pairsOf: основна пара перша, без повторів, сміття й понад ліміт; грід — одна пара', () => {
  assert.deepEqual(pairsOf({ pair: 'BTC/USDT', _ps: ['ETH/USDT', 'BTC/USDT', 'x', null, 'ETH/USDT'] }), ['BTC/USDT', 'ETH/USDT']);
  assert.equal(pairsOf({ pair: 'BTC/USDT', _ps: Array.from({ length: 50 }, (_, i) => `C${i}/USDT`) }).length, MULTI_MAX);
  assert.deepEqual(pairsOf({ pair: 'BTC/USDT', grd: 5, _ps: ['ETH/USDT'] }), ['BTC/USDT']);
  assert.equal(isMulti({ pair: 'BTC/USDT' }, st0(1)), false);
  assert.equal(isMulti({ pair: 'BTC/USDT', _ps: ['BTC/USDT'] }, null), false);
});

test('Новий бот починає з поточного моменту й свічок не завантажує', async () => {
  const calls = [], r = await run({ D: {}, calls, state: null, now: at(S) + 1000 });
  assert.equal(r.state.lt, at(S)); assert.equal(r.events.length, 0); assert.equal(calls.length, 0);
});

test('Угода відкривається на парі з сигналом, а не на першій у списку', async () => {
  const D = { [PS[0]]: flat(), [PS[1]]: flat(), [PS[2]]: dropped };
  const r = await run({ D, state: st0(at(S - 1)), now: at(S) + 1000 });
  assert.equal(r.opened, true); assert.equal(r.pair, PS[2]); assert.equal(r.state.pr, PS[2]);
  assert.deepEqual(r.events.map((e) => e.kind), ['open']); assert.ok(r.state.b.pos.q > 0);
  // вхід такий самий, як у бота з однією парою
  const one = processBot({ g: { ...g, pair: PS[2] }, state: st0(at(S - 1)), candles: dropped, now: at(S) + 1000 });
  assert.deepEqual(r.state.b.pos, one.state.b.pos);
});

test('Одночасні сигнали: перша у списку; раніший сигнал — попереду незалежно від списку', async () => {
  const late = flat(N, DROP + 2);
  let r = await run({ D: { [PS[0]]: flat(), [PS[1]]: dropped, [PS[2]]: dropped }, state: st0(at(S - 1)), now: at(S) + 1000 });
  assert.equal(r.pair, PS[1]);
  r = await run({ D: { [PS[0]]: late, [PS[1]]: flat(), [PS[2]]: dropped }, state: st0(at(S - 1)), now: at(S + 3) + 1000 });
  assert.equal(r.pair, PS[2]);
});

test('Угода є: сигнали інших пар не розглядаються і їхні свічки не завантажуються', async () => {
  const D = { [PS[0]]: dropped, [PS[1]]: dropped, [PS[2]]: dropped };
  const a = await run({ D: { ...D, [PS[0]]: flat(), [PS[1]]: flat() }, state: st0(at(S - 1)), now: at(S) + 1000 });
  const calls = [], r = await run({ D, calls, state: a.state, now: at(S + 1) + 1000 });
  assert.deepEqual([...new Set(calls)], [PS[2]]); assert.equal(r.pair, PS[2]); assert.equal(r.opened, false);
  assert.ok(r.events.every((e) => e.kind !== 'open'));
});

test('Угоду закрито: позначка пари, спільний PnL, нова угода не в тому ж запуску', async () => {
  const D = { [PS[0]]: dropped, [PS[1]]: dropped, [PS[2]]: dropped };
  const up = dropped.slice(0, S + 1).concat(Array.from({ length: 5 }, (_, k) => { const c = dropped[S].c * (1 + 0.02 * (k + 1)); return { t: T0 + (S + 1 + k) * H, o: c / 1.02, h: c, l: c / 1.02, c, v: 1 }; }));
  const a = await run({ D: { ...D, [PS[0]]: flat(), [PS[1]]: flat() }, state: st0(at(S - 1)), now: at(S) + 1000 });
  const r = await run({ D: { ...D, [PS[2]]: up }, state: a.state, now: at(S + 4) + 1000 });
  assert.equal(inDeal(r.state), false); assert.equal(r.state.b.tr.length, 1); assert.equal(r.state.b.tr[0].pr, PS[2]);
  assert.equal(r.events.filter((e) => e.kind === 'close').length, 1); assert.equal(r.events.filter((e) => e.kind === 'open').length, 0);
  assert.equal(r.state.lt, at(S + 4)); assert.ok(r.state.b.cum > 0);
  // далі — інша пара, PnL і угоди зберігаються
  const n = await run({ D: { ...D, [PS[2]]: flat() }, state: { ...r.state, lt: at(S + 5) }, now: at(S + 6) + 1000 });
  assert.equal(n.pair, PS[0]); assert.equal(n.opened, true); assert.equal(n.state.b.cum, r.state.b.cum); assert.equal(n.state.b.tr[0].pr, PS[2]);
});

test('Зайнята пара пропускається — береться наступна з сигналом', async () => {
  const asked = [], r = await run({ D: { [PS[0]]: flat(), [PS[1]]: dropped, [PS[2]]: dropped }, state: st0(at(S - 1)), now: at(S) + 1000, free: async (p) => { asked.push(p); return p !== PS[1]; } });
  assert.equal(r.pair, PS[2]); assert.deepEqual(asked, [PS[1], PS[2]]); assert.deepEqual(r.busy, [PS[1]]);
});

test('Ліміт ризику: сигнал пропущено й пораховано; «зупинка за кнопкою» (scan=false) нічого не відкриває й не з’їдає сигнал', async () => {
  const D = { [PS[0]]: flat(), [PS[1]]: dropped, [PS[2]]: flat() };
  let r = await run({ D, state: st0(at(S - 1)), now: at(S) + 1000, entryOk: false });
  assert.equal(r.opened, false); assert.equal(r.skipped, 1); assert.equal(r.state.lt, at(S));
  r = await run({ D, state: st0(at(S - 1)), now: at(S) + 1000, scan: false });
  assert.equal(r.opened, false); assert.equal(r.state.lt, at(S - 1));
});

test('Пауза після угоди (cd) і межа угод діють на всі пари; пауза бота — теж', async () => {
  const D = { [PS[0]]: flat(), [PS[1]]: dropped, [PS[2]]: dropped }, now = at(S) + 1000, i = Math.floor(dropped[S].t / H);
  const s = st0(at(S - 1));
  assert.equal((await run({ D, now, state: { ...s, b: { ...s.b, cd: i + 1 } } })).opened, false);
  assert.equal((await run({ D, now, state: { ...s, b: { ...s.b, cd: i } } })).opened, true);
  assert.equal((await run({ D, now, g: { ...g, maxd: 2 }, state: { ...s, b: { ...s.b, nd: 2 } } })).opened, false);
  assert.equal((await run({ D, now, state: s, spans: [[0, at(S) - 1]] })).opened, false);
});

test('Одна пара без свічок не зупиняє решту; без жодної — помилка (повтор наступного разу)', async () => {
  const r = await run({ D: { [PS[2]]: dropped }, state: st0(at(S - 1)), now: at(S) + 1000 });
  assert.equal(r.pair, PS[2]); assert.deepEqual(r.miss, [PS[0], PS[1]]);
  await assert.rejects(run({ D: {}, state: st0(at(S - 1)), now: at(S) + 1000 }), /немає свічок/);
});

test('Немає нової закритої свічки — жодного запиту до біржі', async () => {
  const calls = []; await run({ D: {}, calls, state: st0(at(S)), now: at(S) + 10 * 60e3 }); assert.equal(calls.length, 0);
});

test('«Почати угоду зараз»: перша вільна пара списку, команда спрацьовує один раз', async () => {
  const D = { [PS[0]]: flat(), [PS[1]]: flat(), [PS[2]]: flat() }, state = { ...st0(at(S - 1)), fl: { go: 1 } };
  const r = await run({ D, state, now: at(S) + 1000, free: async (p) => p !== PS[0] });
  assert.equal(r.pair, PS[1]); assert.equal(r.goUsed, 1);
});

test('Поки біржа не завершила попередню угоду, нової немає; без біржі це не заважає', async () => {
  const D = { [PS[0]]: flat(), [PS[1]]: dropped, [PS[2]]: flat() }, now = at(S) + 1000, base = { ...st0(at(S - 1)), pr: PS[2], prx: 1 };
  for (const x of [{ pend: [{ kind: 'close' }] }, { xs: { amt: 2 } }, { xr: { due: 2 } }, { fl: { po: 'a' } }]) {
    const r = await run({ D, now, state: { ...base, ...x }, live: true });
    assert.equal(r.opened, false, JSON.stringify(x)); assert.equal(r.pair, PS[2]);
  }
  assert.equal((await run({ D, now, state: { ...base, pend: [{ kind: 'close' }] }, live: false })).opened, true);
});

test('Бот, повернутий до однієї пари, доводить угоду на іншій до кінця', async () => {
  const a = await run({ D: { [PS[0]]: flat(), [PS[1]]: flat(), [PS[2]]: dropped }, state: st0(at(S - 1)), now: at(S) + 1000 });
  assert.equal(isMulti({ pair: PS[0] }, a.state), true);
  const calls = [], r = await run({ pairs: [PS[0]], D: { [PS[2]]: dropped }, calls, state: a.state, now: at(S + 1) + 1000 });
  assert.equal(r.pair, PS[2]); assert.deepEqual(calls, [PS[2]]);
});

test('freshDeal: сліди попередньої угоди не переходять на нову пару, решта прапорців лишається', () => {
  const s = freshDeal({ pend: [{ kind: 'close' }], xs: { amt: 1 }, xr: { from: 1, at: 5, l: [1], en: [] }, fl: { lb: 'x', xc: 1, tid: 3, nots: 1, sa: 1, cmd: 7 } }, 100);
  assert.deepEqual(s, { pend: [], xr: { from: 1, at: 100, l: [1], en: [] }, fl: { sa: 1, cmd: 7 } });
});

const B = (id, config, state = null) => ({ id, user_id: 'u', config: { _tn: true, fut: 1, ...config }, state });
test('Власник пари: бот на кілька пар займає лише пару своєї угоди й не відбирається меншим id', () => {
  const ps = { pair: PS[0], _ps: PS }, deal = { b: { pos: { q: 1 } }, pr: PS[1] }, k = (p) => `u|bybit|${p}`;
  let o = owners([B('b', ps), B('c', { pair: PS[0] })]);
  assert.equal(o.get(k(PS[0])), 'c'); assert.equal(o.size, 1);
  o = owners([B('a', { pair: PS[1] }), B('b', ps, { ...deal, prx: 1 })]);
  assert.equal(o.get(k(PS[1])), 'b', 'угоду на біржі веде бот, що її відкрив');
  o = owners([B('a', ps, deal), B('b', { pair: PS[1] })]);
  assert.equal(o.get(k(PS[1])), 'b', 'угода лише в моделі пару не займає');
  o = owners([B('a', { pair: PS[0] }), B('b', ps, { b: { pos: { q: 1 } } })]);
  assert.equal(o.get(k(PS[0])), 'a', 'угода з часів однієї пари — на загальних підставах');
});

test('handleBot зберігає пару угоди й облік біржі у стані', async () => {
  const saved = [], r = await run({ D: { [PS[0]]: flat(), [PS[1]]: flat(), [PS[2]]: dropped }, state: { ...st0(at(S - 1)), xr: { from: 1, at: 1, l: [], en: [] } }, now: at(S) + 1000 });
  const msgs = [];
  await handleBot({ bot: { id: 'b1', state: null }, g: { ...g, pair: r.pair }, r, symbol: 'SOLUSDT', mirror: false, native: false, ex: null, save: async (s) => (saved.push(s), true), log: async (_l, t) => { msgs.push(t); }, notify: async () => {} });
  assert.equal(saved[0].pr, PS[2]); assert.ok(saved[0].xr); assert.match(msgs[0], /SOL\/USDT Long — відкрито/);
  assert.equal(holds(saved[0]), true);
});

test('Тижневий звіт: бот на кілька пар — «BTC/USDT +2»', () => {
  const now = at(S), t = weekReport({ now, bots: [{ g, cfg: { pair: PS[0], _ps: PS }, state: { b: { tr: [{ ts: now - H, pnl: 1, n: 1 }] } } }] });
  assert.match(t, /BTC\/USDT \+2:/);
});

test('index.ts: перевірка пари перед входом, очищення стану й запис власника', async () => {
  const src = await readFile(new URL('../supabase/functions/runner/index.ts', import.meta.url), 'utf8');
  for (const x of ['scan: !only', 'bot.state = freshDeal(', 'owner.set(ownKey(bot, r.pair), bot.id)', 'ex.positions(']) assert.ok(src.includes(x), x);
});
