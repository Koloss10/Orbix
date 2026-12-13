// Бренд Okavo (до 13.12.2026 — Orbix). У збережених налаштуваннях (zset) користувачів лишився brand:'orbix',
// якого більше немає в BRANDS: без заміни BRANDS[SET.brand].n падає ще до запуску інтерфейсу.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), vm = require('vm');

const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'js', '11-theme-notify.js'), 'utf8');
const setAt = src.indexOf('let SET=ld(');
const block = src.slice(src.indexOf('const BRANDS='), src.indexOf('\n', setAt));

function loadWith(stored) {
  const ctx = { ld: (k, d) => (k === 'zset' && stored ? { ...d, ...stored } : d) };
  vm.runInNewContext(block + '\n;this.SET=SET;this.BRANDS=BRANDS;', ctx);
  return ctx;
}

test('Бренд: збережений старий brand:"orbix" одразу замінюється на okavo', () => {
  const { SET, BRANDS } = loadWith({ brand: 'orbix' });
  assert.equal(SET.brand, 'okavo');
  assert.equal(BRANDS[SET.brand].n, 'OKAVO');
});

test('Бренд: відомий бренд лишається як є, а без налаштувань — okavo', () => {
  assert.equal(loadWith({ brand: 'kvantix' }).SET.brand, 'kvantix');
  assert.equal(loadWith(null).SET.brand, 'okavo');
});
