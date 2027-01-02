import test from 'node:test';
import assert from 'node:assert/strict';
import { ptStep, ptClose, ptLink } from '../supabase/functions/runner/ptrend.js';

const D = 864e5;
// три монети: A росте, B падає, C — бічний рух; 200 закритих денних свічок
const mk = (a, ph) => [...Array(200)].map((_, i) => ({ t: (i + 1) * D, c: 100 * Math.exp(a * i + 0.02 * Math.sin(i * ph)) }));
const S = { 'A/USDT': mk(0.004, 1.1), 'B/USDT': mk(-0.003, 0.7), 'C/USDT': mk(0, 0.3) };
const BOT = (o = {}) => ({ id: '11111111-2222-3333-4444-555555555555', pairs: Object.keys(S), dep: 1000, tv: 0.25, lo: false, live: true, state: {}, ...o });

/* підставна біржа Bybit Demo: позиції з ринкових ордерів; дубль orderLinkId — помилка 110072, як на біржі */
function fakeEx({ failOn = null } = {}) {
  const pos = {}, seen = new Set(), log = [];
  return {
    native: true, log, pos,
    async positions() { return Object.entries(pos).filter(([, a]) => a).map(([symbol, amt]) => ({ symbol, amt })); },
    async filt() { return { step: 0.001, minQty: 0.001, minN: 5, tick: 0.01 }; },
    async mark() { return 100; },
    async leverage() {},
    async market(symbol, side, qty, ro, link) {
      if (seen.has(link)) { const e = new Error('duplicate'); e.code = 110072; throw e; }
      if (failOn && failOn(symbol, log.length)) throw new Error('network');
      seen.add(link); log.push({ symbol, side, qty, ro, link });
      const cur = pos[symbol] || 0, d = side === 'BUY' ? qty : -qty;
      if (ro && Math.abs(cur + d) > Math.abs(cur)) throw new Error('reduceOnly would increase');
      pos[symbol] = +(cur + d).toFixed(6);
      return { price: 100 };
    },
  };
}
const saveOk = async () => true;

test('Перша перебудова: стан із наміром зберігається до ордерів; A — Long, B — Short; другий запуск того ж дня — нічого', async () => {
  const ex = fakeEx(), order = [];
  const save = async (st) => { order.push(['save', ex.log.length, !!st.pend]); return true; };
  const r = await ptStep({ bot: BOT(), S, ex, now: 1, save });
  assert.deepEqual(order[0], ['save', 0, true], 'збереження з pend — до першого ордера');
  assert.ok(ex.pos.AUSDT > 0 && ex.pos.BUSDT < 0);
  assert.equal(r.state.day, 200 * D); assert.ok(!r.state.pend); assert.ok(r.text.includes('Перебудова'));
  assert.ok(ex.log.every((o) => o.link.startsWith('ox111111112222-') && o.link.length <= 36));
  assert.equal(await ptStep({ bot: BOT({ state: r.state }), S, ex, now: 2, save }), null);
});

test('Збій ордера: день не позначено, повтор добудовує лише решту (без дублів), модель рахується один раз', async () => {
  let n = 0;
  const ex = fakeEx({ failOn: (s) => s === 'BUSDT' && n++ === 0 });
  const r1 = await ptStep({ bot: BOT(), S, ex, now: 1, save: saveOk });
  assert.equal(r1.state.err, 'order'); assert.ok(r1.state.pend); assert.ok(!r1.state.day);
  const eq1 = r1.state.eq, before = ex.log.length;
  const r2 = await ptStep({ bot: BOT({ state: r1.state }), S, ex, now: 2, save: saveOk });
  assert.equal(r2.state.day, 200 * D); assert.equal(r2.state.err, null); assert.equal(r2.state.eq, eq1);
  assert.ok(ex.log.slice(before).every((o) => o.symbol === 'BUSDT'), 'повтор — лише невиконана монета');
  assert.ok(ex.pos.BUSDT < 0);
});

test('CAS не пройшов — жодного ордера', async () => {
  const ex = fakeEx();
  assert.equal(await ptStep({ bot: BOT(), S, ex, now: 1, save: async () => false }), null);
  assert.equal(ex.log.length, 0);
});

test('Зарезервована іншим ботом монета не чіпається; без live — лише модель, без ордерів', async () => {
  const ex = fakeEx();
  ex.pos.AUSDT = -0.5; // позиція іншого бота
  await ptStep({ bot: BOT(), S, ex, reserved: new Set(['A/USDT']), now: 1, save: saveOk });
  assert.equal(ex.pos.AUSDT, -0.5); assert.ok(!ex.log.some((o) => o.symbol === 'AUSDT'));
  const ex2 = fakeEx(), r = await ptStep({ bot: BOT({ live: false }), S, ex: ex2, now: 1, save: saveOk });
  assert.equal(ex2.log.length, 0); assert.equal(r.state.day, 200 * D); assert.ok(r.text.includes('без ордерів'));
});

test('Live без ключа: модель далі, помилка keys; «Закрити все» закриває лише монети бота reduceOnly', async () => {
  const r = await ptStep({ bot: BOT(), S, ex: null, now: 1, save: saveOk });
  assert.equal(r.state.err, 'keys'); assert.equal(r.state.day, 200 * D);
  const ex = fakeEx();
  const r1 = await ptStep({ bot: BOT(), S, ex, now: 1, save: saveOk });
  ex.pos.XUSDT = 3; // чужа позиція поза кошиком
  const c = await ptClose({ bot: BOT({ state: r1.state }), ex, now: 5 });
  assert.ok(c.closed.length >= 2); assert.equal(ex.pos.XUSDT, 3);
  assert.ok(Object.entries(ex.pos).filter(([k]) => k !== 'XUSDT').every(([, a]) => a === 0));
  assert.ok(ex.log.slice(-c.closed.length).every((o) => o.ro));
  assert.deepEqual(c.state.w, {});
});

test('Монета, прибрана з кошика, закривається на наступній перебудові', async () => {
  const ex = fakeEx();
  const r1 = await ptStep({ bot: BOT(), S, ex, now: 1, save: saveOk });
  assert.ok(ex.pos.AUSDT > 0);
  const S2 = Object.fromEntries(Object.entries(S).map(([k, v]) => [k, [...v, { t: 201 * D, c: v[v.length - 1].c }]]));
  delete S2['A/USDT'];
  const S3 = { ...S2, 'D/USDT': mk(0.001, 0.5).concat([{ t: 201 * D, c: 100 }]) };
  await ptStep({ bot: BOT({ pairs: ['B/USDT', 'C/USDT', 'D/USDT'], state: r1.state }), S: S3, ex, now: 2, save: saveOk });
  assert.equal(ex.pos.AUSDT, 0, 'A закрито');
  assert.equal(ptLink('11111111-2222-3333-4444-555555555555', 200 * D, 'o', 2), 'ox111111112222-' + Math.floor(200 * D / 1000).toString(36) + '-o2');
});

test('Фільтр стейблкоїнів: приплив — Short не відкривається; sf=false — як раніше', async () => {
  const up = [...Array(200)].map((_, i) => [(i + 1) * D, 1000 + i]);
  const ex = fakeEx(), r = await ptStep({ bot: BOT(), S, ex, now: 1, save: saveOk, stc: up });
  assert.ok(!(ex.pos.BUSDT < 0), 'без Short B'); assert.ok(r.text.includes('без Short'));
  const ex2 = fakeEx(); await ptStep({ bot: BOT({ sf: false }), S, ex: ex2, now: 1, save: saveOk, stc: up });
  assert.ok(ex2.pos.BUSDT < 0);
});

test('Періоди тренду бота (hz): 14/28/56 не зважає на 7-денний розворот; без hz — як раніше 7/14/28/56', async () => {
  // A росла, а останні 7 днів трохи падає: 7-денний сигнал від'ємний, решта — додатні
  const turn = { ...S, 'A/USDT': S['A/USDT'].map((x, i) => (i < 193 ? x : { t: x.t, c: S['A/USDT'][192].c * (1 - 0.004 * (i - 192)) })) };
  const w = async (o) => (await ptStep({ bot: BOT({ live: false, sf: false, ...o }), S: turn, ex: null, now: 1, save: saveOk })).state.w;
  const old = await w({}), std = await w({ hz: '7,14,28,56' }), calm = await w({ hz: '14,28,56' });
  assert.deepEqual(old, std);
  assert.ok(calm['A/USDT'] / Math.abs(calm['B/USDT']) > 1.5 * std['A/USDT'] / Math.abs(std['B/USDT']), 'без 7 днів частка A більша');
});

test('runner читає з бази фільтр стейблкоїнів і періоди тренду бота', async () => {
  const src = await (await import('node:fs/promises')).readFile(new URL('../supabase/functions/runner/index.ts', import.meta.url), 'utf8');
  const sel = src.match(/from\("pt_bots"\)\.select\("([^"]+)"\)\.or/)[1].split(',');
  assert.ok(sel.includes('hz') && sel.includes('sf'));
});
