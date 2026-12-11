// Стоп від останнього ордера сітки (g.slb, v53): рівень фіксується на вході й не рухається з докупівлями; сервер ставить той самий.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { slStop } from '../supabase/functions/runner/mirror.js';
const require = createRequire(import.meta.url);
const E = require('./load-engine').loadEngine();
const H = 36e5, T = Date.UTC(2026, 0, 5);
const G = (o) => ({ ...E.DEF, pair: 'BTC/USDT', d: 1, base: 10, lev: 1, orders: 3, step: 0.02, smul: 1, vmul: 1, tp: 0.05, sl: 0.03, fee: 0, ftk: 0, fmk: 0, slip: 0, cd: 0, flx: 0, ...o });
// 100 → плавне падіння на 1 % за свічку
const C = [...Array(15)].map((_, i) => { const c = 100 * (1 - 0.01 * i); return { t: T + i * H, o: i ? 100 * (1 - 0.01 * (i - 1)) : 100, h: i ? 100 * (1 - 0.01 * (i - 1)) : 100, l: c, c, v: 1 }; });

test('Рушій: SL від останнього ордера = рівень 3-го ордера × (1 − sl), фіксований', () => {
  const b = new E.Bot(G({ slb: 1 }));
  b.step(0, C[0], true);
  const sb = b.pos.sb, last = 100 * 0.98 * 0.98;
  assert.ok(Math.abs(sb - last * 0.97) < 1e-9, `${sb}`);
  for (let i = 1; i < C.length && b.pos; i++) b.step(i, C[i], false);
  const t = b.tr[0]; assert.ok(t && t.sl, 'закрито стопом'); assert.equal(t.n, 3, 'усі ордери встигли');
  const x = t.f[t.f.length - 1].p; assert.ok(Math.abs(x - sb) / sb < 0.002, `вихід ${x} біля ${sb}`);
  assert.ok(Math.abs(E.lv(G({ slb: 1 }), 100).sl - sb) < 1e-6, 'lv показує той самий рівень');
});

test('Без slb стоп рахується від середньої (як було)', () => {
  const b = new E.Bot(G({ slb: 0 }));
  b.step(0, C[0], true); assert.equal(b.pos.sb, undefined);
});

test('Сервер: slStop бере зафіксований рівень моделі', () => {
  assert.equal(slStop({ d: 1, sl: 0.03, slb: 1 }, { q: 1, avg: 99, sb: 90.5 }, [{ price: 96, qty: 1 }]), 90.5);
  assert.ok(Math.abs(slStop({ d: 1, sl: 0.03, slb: 0 }, { q: 1, avg: 100, sb: 90.5 }, []) - 97) < 1e-9);
});
