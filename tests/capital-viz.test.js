// «Великий капітал»: статистика — візуальні плитки (спарклайн, стовпці навколо нуля, шкала, частки Long/Short).
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), vm = require('vm');

const code = fs.readFileSync(path.join(__dirname, '..', 'src', 'js', '16-capital-viz.js'), 'utf8');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ctx = {
  esc, n2: (x, d = 0) => (+x).toFixed(d), cls: (x) => (x > 0 ? 'up' : x < 0 ? 'dn' : ''),
  capUsd: (v) => (Math.abs(v) / 1e6).toFixed(1) + ' млн $', Date, JSON, Math,
};
vm.runInNewContext(code + '\nthis.cvBars=cvBars;this.cvSpark=cvSpark;this.cvGauge=cvGauge;this.cvSplit=cvSplit;this.capViz=capViz;', ctx);
const count = (s, re) => (s.match(re) || []).length;

test('Стовпці: по одному на значення, вгору зелені, вниз червоні, лінія нуля і підказки для дотику', () => {
  const h = ctx.cvBars([5, -3, 0, 2], ['a', 'b', 'c', 'd'], 'за 4 дні');
  assert.equal(count(h, /<rect /g), 4);
  assert.equal(count(h, /class="up"/g), 3); assert.equal(count(h, /class="dn"/g), 1);
  assert.ok(h.includes('class="cvz"') && h.includes('data-tips=') && h.includes('aria-label="за 4 дні"'));
  assert.equal(ctx.cvBars([], [], ''), '');
});

test('Спарклайн: лінія й заливка, щонайменше дві точки; підказки екрануються', () => {
  const h = ctx.cvSpark([1, 3, 2], ['<x>', 'b', 'c'], 'd');
  assert.ok(h.includes('class="cvp"') && h.includes('class="cva"') && !h.includes('<x>'));
  assert.equal(ctx.cvSpark([1], ['a'], 'd'), '');
});

test('Шкала страху й жадібності: 0 — стрілка ліворуч, 100 — праворуч, 50 — вгору', () => {
  const tip = (v) => { const m = ctx.cvGauge(v).match(/x2="([\d.]+)" y2="([\d.]+)"/); return [+m[1], +m[2]]; };
  assert.ok(tip(0)[0] <= 21 && Math.abs(tip(0)[1] - 58) < 0.5); assert.ok(tip(100)[0] >= 99); assert.ok(Math.abs(tip(50)[0] - 60) < 0.5 && tip(50)[1] < 20);
  assert.ok(ctx.cvGauge(150).includes('aria-label="Страх і жадібність: 100 з 100"'));
});

test('Частки Long/Short: відсотки в сумі 100, без даних — 50/50', () => {
  const h = ctx.cvSplit(3, 1, 'Long', 'Short');
  assert.ok(h.includes('width:75%') && h.includes('width:25%') && h.includes('Long 75 %') && h.includes('Short 25 %'));
  assert.ok(ctx.cvSplit(0, 0, 'L', 'S').includes('width:50%'));
});

test('Плитки: лише для наявних даних; найновіші значення праворуч', () => {
  const day = (i) => new Date(Date.UTC(2026, 11, 12 - i)).toISOString();
  const d = {
    st: Array.from({ length: 12 }, (_, i) => ({ t: day(i), v: 1000 - i * 10 })), eb: [{ t: day(0), v: 120 }, { t: day(1), v: -40 }], ee: [],
    fg: [{ t: day(0), v: 72 }], cb: [], tb: [{ t: day(0), v: 1.8, meta: { long: 0.64 } }],
    hb: [{ t: day(0), v: 2e8, meta: { acc: 30, long: 18, short: 12 } }], he: [],
  };
  const h = ctx.capViz(d);
  assert.equal(count(h, /class="ct[ "]/g), 5);           // стейбли, ETF BTC, страх, топ-трейдери, кити BTC
  assert.ok(h.includes('ETF BTC') && !h.includes('ETF ETH') && !h.includes('Coinbase'));
  const tips = JSON.parse(h.match(/data-tips="([^"]*)"/)[1].replace(/&quot;/g, '"'));
  assert.ok(tips[tips.length - 1].includes('1.0 млрд') && tips[0].includes('0.9 млрд'), 'найновіше значення стейблкоїнів праворуч');
  assert.equal(ctx.capViz({ st: [], eb: [], ee: [], fg: [], cb: [], tb: [], hb: [], he: [] }), '');
});
