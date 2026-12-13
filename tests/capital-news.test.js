// «Великий капітал»: новини — картки з фото, заголовком і переказом мовою програми, нижче — посилання на джерело.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), vm = require('vm');

const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'js', '16-capital.js'), 'utf8');
const line = src.split('\n').find((l) => l.startsWith('function capNews('));
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ctx = { esc, tm: () => '12:00' };
vm.runInNewContext(line + '\nthis.capNews=capNews;', ctx);

const item = { t: '2026-12-12T10:00:00Z', src: 'CoinDesk', title: 'BTC <b>up</b>', url: 'https://coindesk.com/a', score: 1,
  img: 'https://img.c.com/a.jpg', i18n: { uk: { t: 'Біткоїн росте', s: 'Притоки в ETF рекордні.' } } };

test('Картка: фото, заголовок і переказ мовою програми, посилання на джерело внизу', () => {
  const h = ctx.capNews(item, 'uk');
  assert.ok(h.includes('<img') && h.includes('src="https://img.c.com/a.jpg"') && h.includes('loading="lazy"') && h.includes('referrerpolicy="no-referrer"'));
  assert.ok(h.includes('Біткоїн росте') && h.includes('Притоки в ETF рекордні.'));
  assert.ok(h.indexOf('Притоки') < h.indexOf('href="https://coindesk.com/a"'), 'посилання нижче тексту');
  assert.ok(h.includes('CoinDesk'));
});

test('Картка: без перекладу — оригінальний заголовок (екранований), без фото — без <img>; лише https-фото', () => {
  const h = ctx.capNews({ ...item, img: null, i18n: null }, 'uk');
  assert.ok(h.includes('BTC &lt;b&gt;up&lt;/b&gt;') && !h.includes('<img'));
  assert.ok(!ctx.capNews({ ...item, img: 'javascript:alert(1)' }, 'uk').includes('<img'));
  assert.ok(!ctx.capNews({ ...item, url: 'javascript:alert(1)' }, 'uk').includes('javascript:'));
});
