import test from 'node:test';
import assert from 'node:assert/strict';
import { botConfig } from '../supabase/functions/runner/core.js';
import { watch } from '../supabase/functions/runner/watch.js';
import { bxSig, normG, DEF } from '../supabase/functions/runner/engine.js';

const D = 864e5, NOW = 200 * D;
const g0 = normG({ ...DEF, pair: 'ETH/USDT', tf: 1, d: 1, fut: 1, lev: 2, base: 10, orders: 4, tp: 0.015, sl: 0.08 });
const bx = { pd: 1, wr: 70, tw: 5, at: 0, k: bxSig(g0) };
const cfgOf = (o = {}) => ({ ...g0, _bx: bx, _t0: NOW - 30 * D, _tn: true, _srv: true, ...o });
const losing = [...Array(6)].map((_, i) => ({ ts: NOW - (i + 1) * D, pnl: i < 1 ? 1 : -2 }));
const winning = [...Array(6)].map((_, i) => ({ ts: NOW - (i + 1) * D, pnl: 2 }));

test('Відбиток очікування переживає шлях браузер → config → botConfig сервера', () => {
  assert.equal(bxSig(botConfig(cfgOf())), bx.k);
});

test('Відставання: попередження й автопауза раз на добу, повтор не частіше 7 днів; _ap=false — без паузи', () => {
  const cfg = cfgOf(), g = botConfig(cfg);
  const w = watch({ g, cfg, state: { b: { tr: losing } }, now: NOW, want: true });
  assert.equal(w.drift.st, 'warn'); assert.equal(w.notes.length, 1); assert.equal(w.state.fl.sa, 1); assert.equal(w.state.fl.sad, 1);
  assert.equal(watch({ g, cfg, state: w.state, now: NOW + 60e3, want: true }).notes.length, 0, 'той самий день — без повтору');
  assert.equal(watch({ g, cfg, state: w.state, now: NOW + 2 * D, want: true }).notes.length, 0, 'менше 7 днів — без повтору');
  const n = watch({ g, cfg: { ...cfg, _ap: false }, state: { b: { tr: losing } }, now: NOW, want: true });
  assert.equal(n.notes.length, 1); assert.ok(!n.state.fl.sa);
});

test('Після «Відновити» (fl.dok) 14 днів без автопаузи; змінені налаштування — сторож мовчить', () => {
  const cfg = cfgOf(), g = botConfig(cfg);
  const w = watch({ g, cfg, state: { b: { tr: losing }, fl: { dok: NOW - D } }, now: NOW, want: true });
  assert.equal(w.notes.length, 0); assert.ok(!w.state.fl.sa);
  const g2 = botConfig({ ...cfg, tp: 0.03 });
  assert.equal(watch({ g: g2, cfg: { ...cfg, tp: 0.03 }, state: { b: { tr: losing } }, now: NOW, want: true }).drift.st, 'na');
});

test('Пробний запуск: до кінця — без біржі; потім, якщо модель без угоди й не відстає, ордери вмикаються раз і назавжди', () => {
  const cfg = cfgOf({ _tr: NOW + D }), g = botConfig(cfg);
  assert.equal(watch({ g, cfg, state: { b: { tr: winning } }, now: NOW, want: true }).trial, true);
  assert.equal(watch({ g, cfg, state: { b: { tr: winning, pos: { q: 1 } } }, now: NOW + 2 * D, want: true }).trial, true, 'угода моделі з пробного періоду — без біржі до її кінця');
  const ok = watch({ g, cfg, state: { b: { tr: winning } }, now: NOW + 2 * D, want: true });
  assert.equal(ok.trial, false); assert.equal(ok.state.fl.trd, 1); assert.equal(ok.notes.length, 1);
  assert.equal(watch({ g, cfg, state: ok.state, now: NOW + 3 * D, want: true }).trial, false);
  const bad = watch({ g, cfg, state: { b: { tr: losing } }, now: NOW + 2 * D, want: true });
  assert.equal(bad.trial, true); assert.ok(bad.state.fl.trw); assert.ok(!bad.state.fl.trd);
  assert.equal(watch({ g, cfg, state: { b: { tr: winning } }, now: NOW, want: false }).trial, false, 'без «Тестнет» пробного режиму немає');
});

import { reportDue, weekReport } from '../supabase/functions/runner/report.js';
test('Щотижневий звіт: лише понеділок 07:00–07:04 UTC; підсумки тижня, відставання, портфельний бот', () => {
  assert.equal(reportDue(Date.UTC(2026, 11, 14, 7, 0, 3)), true);
  assert.equal(reportDue(Date.UTC(2026, 11, 14, 7, 5, 0)), false);
  assert.equal(reportDue(Date.UTC(2026, 11, 15, 7, 0, 0)), false);
  const cfg = cfgOf(), g = botConfig(cfg);
  const t = weekReport({ now: NOW, bots: [{ g, cfg, state: { b: { tr: [...losing, { ts: NOW - 25 * D, pnl: 50 }] } } }],
    pt: { status: 'running', live: false, state: { hist: [[NOW - 8 * D, 1], [NOW - D, 1.05]] } } });
  assert.ok(t.includes('угод за тиждень: 6')); assert.ok(t.includes('-9.00 USDT')); assert.ok(t.includes('Відстають від бектесту'));
  assert.ok(t.includes('модель за тиждень +5.00 %'));
  assert.equal(weekReport({ now: NOW, bots: [], pt: null }), null);
});
