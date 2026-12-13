// Okavo Pilot встановлюється як застосунок (PWA): маніфест і іконки лежать поруч зі сторінкою й підключені в ній.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');

const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const pngSize = (f) => {
  const b = fs.readFileSync(path.join(root, f));
  assert.equal(b.subarray(1, 4).toString(), 'PNG', f);
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
};

test('PWA: маніфест валідний, кожна іконка існує з заявленим розміром', () => {
  const m = JSON.parse(read('manifest.webmanifest'));
  assert.equal(m.short_name, 'Okavo Pilot');
  assert.equal(m.display, 'standalone');
  assert.equal(m.start_url, './orbix.html');            // працює з піддиректорії GitHub Pages
  assert.equal(m.scope, './');
  assert.ok(m.theme_color && m.background_color);
  for (const i of m.icons) {
    assert.ok(fs.existsSync(path.join(root, i.src)), i.src);
    if (i.type === 'image/png') assert.deepEqual(pngSize(i.src), i.sizes.split('x').map(Number), i.src);
  }
  assert.ok(m.icons.some((i) => i.sizes === '192x192') && m.icons.some((i) => i.sizes === '512x512'));
});

test('PWA: сторінка підключає маніфест, apple-touch-іконку й колір теми', () => {
  for (const f of ['src/orbix.template.html', 'orbix.html']) {
    const html = read(f);
    assert.ok(html.includes('<link rel="manifest" href="manifest.webmanifest">'), f);
    assert.ok(html.includes('<link rel="apple-touch-icon" href="apple-touch-icon.png">'), f);
    assert.match(html, /<meta name="theme-color" content="#[0-9A-Fa-f]{6}">/, f);
  }
  assert.deepEqual(pngSize('apple-touch-icon.png'), [180, 180]);
});
