import test from 'node:test';
import assert from 'node:assert/strict';
import { balData, brakeUntil, cbPremium, farNum, hexAmt, hlNet, hlTop, newsPrompt, newsWork, parseFarside, parseRss, parseScores, walletDeltas, walletText, DAY } from '../supabase/functions/intel/logic.js';

test('Farside: числа в дужках — відтік, «-» — немає; рядки таблиці → денні суми', () => {
  assert.equal(farNum('(1,113.7)'), -1113.7); assert.equal(farNum('655.3'), 655.3); assert.equal(farNum('-'), null);
  const row = (d, cells) => `<tr><td><span>${d}</span></td>${cells.map((c) => `<td><span>${c}</span></td>`).join('')}</tr>`;
  const html = `<table class="etf">${row('10 Dec 2026', ['40.8', '(41.2)', '0.0', '0.0', '0.0', '5.5', '4.7', '(3.7)', '0.8', '(7.7)', '(31.3)', '0.0', '(40.8)'])}${row('11 Dec 2026', ['-', '(121.4)', '0.0', '0.0', '0.0', '0.0', '-', '0.0', '0.0', '0.0', '0.0', '0.0', '(121.4)'])}<tr><td>Total</td><td>1</td></tr></table>`;
  const r = parseFarside(html);
  assert.equal(r.length, 2); assert.equal(r[0].t, Date.UTC(2026, 11, 10)); assert.equal(r[0].v, -40.8); assert.equal(r[1].v, -121.4);
});

test('RSS: заголовок із CDATA, посилання, дата; записи без дати пропускаються', () => {
  const x = `<rss><channel><item><title><![CDATA[Bitcoin &amp; ETFs rally]]></title><link>https://a.com/1</link><pubDate>Sat, 12 Dec 2026 01:00:00 +0000</pubDate></item><item><title>No date</title><link>https://a.com/2</link></item></channel></rss>`;
  const r = parseRss(x, 'A');
  assert.equal(r.length, 1); assert.equal(r[0].title, 'Bitcoin & ETFs rally'); assert.equal(r[0].t, Date.UTC(2026, 11, 12, 1));
});

test('Премія Coinbase: лише закрита година, спільна для обох бірж', () => {
  const H = 36e5, now = 100 * H + 60e3;
  const cb = [[99 * 3600, 0, 0, 0, 101, 1], [98 * 3600, 0, 0, 0, 100, 1], [100 * 3600, 0, 0, 0, 999, 1]];
  const bn = [[98 * H, 0, 0, 0, 100], [99 * H, 0, 0, 0, 100], [100 * H, 0, 0, 0, 100]];
  const p = cbPremium(cb, bn, now);
  assert.equal(p.t, 99 * H); assert.ok(Math.abs(p.v - 0.01) < 1e-12);
});

test('Hyperliquid: найбільші рахунки з початку таблиці; чиста позиція Long − Short', () => {
  const t = '{"leaderboardRows": [{"ethAddress": "0x' + 'a'.repeat(40) + '", "accountValue": "10.5"}, {"ethAddress": "0x' + 'B'.repeat(40) + '", "accountValue": "99"}, {"ethAddress": "0x' + 'c'.repeat(40);
  const top = hlTop(t, 5);
  assert.equal(top.length, 2); assert.equal(top[0].a, '0x' + 'b'.repeat(40));
  const n = hlNet([{ assetPositions: [{ position: { coin: 'BTC', szi: '2', positionValue: '100000' } }, { position: { coin: 'ETH', szi: '-5', positionValue: '9000' } }] },
    { assetPositions: [{ position: { coin: 'BTC', szi: '-1', positionValue: '30000' } }, { position: { coin: 'SOL', szi: '9', positionValue: '5' } }] }]);
  assert.equal(n.BTC.net, 70000); assert.equal(n.BTC.long, 1); assert.equal(n.BTC.short, 1); assert.equal(n.ETH.net, -9000);
});

test('Гаманці: перший замір без подій, зміни ≥ $1 млн — події; запобіжник від відтоку ≥ $50 млн за добу', () => {
  assert.equal(balData('0xAbC').length, 2 + 8 + 64); assert.equal(hexAmt('0x0de0b6b3a7640000', 18), 1);
  const px = { BTC: 50000, ETH: 2000 };
  assert.deepEqual(walletDeltas(null, { BTC: 5 }, px), []);
  const e = walletDeltas({ BTC: 100, USDC: 5e6 }, { BTC: 40, USDC: 5.5e6 }, px);
  assert.equal(e.length, 1); assert.equal(e[0].asset, 'BTC'); assert.equal(e[0].usd, -3e6);
  const now = 10 * DAY;
  assert.equal(brakeUntil([{ t: now - 3600e3, usd: -30e6 }, { t: now - 2 * DAY, usd: -90e6 }], now), 0);
  assert.equal(brakeUntil([{ t: now - 3600e3, usd: -30e6 }, { t: now - 7200e3, usd: -25e6 }], now), now + 12 * 3600e3);
  const txt = walletText({ label: 'Уряд США', kind: 'gov', source: 'Arkham, 2023: x' }, { asset: 'BTC', delta: -1000, usd: -50e6 });
  assert.ok(txt.includes('відтік 1') && txt.includes('50.0 млн') && txt.includes('Джерело атрибуції: Arkham, 2023'));
});

test('Оцінки новин: лише валідні індекси, оцінка в межах −2…2, невідомий тег → other', () => {
  const r = parseScores('ось: [{"i":0,"s":5,"tag":"etf"},{"i":7,"s":1},{"i":1,"s":-1.4,"tag":"xx"}]', 2);
  assert.equal(JSON.stringify(r), JSON.stringify([{ i: 0, s: 2, tag: 'etf' }, { i: 1, s: -1, tag: 'other' }]));
  assert.deepEqual(parseScores('немає json', 3), []);
});

test('RSS: фото (media:content, enclosure, <img> в описі) лише https і короткий опис без HTML', () => {
  const it = (extra) => `<item><title>T</title><link>https://a.com/x</link><pubDate>Sat, 12 Dec 2026 01:00:00 +0000</pubDate>${extra}</item>`;
  const x = `<rss><channel>${it('<media:content url="https://img.a.com/1.jpg" medium="image"/><description><![CDATA[<p>Bitcoin <b>rose</b> &amp; fell.</p>]]></description>')}`
    + it('<enclosure url="https://img.a.com/2.png" type="image/png" length="1"/>')
    + it('<description><![CDATA[<img src="https://img.a.com/3.webp" /> Text ' + 'w '.repeat(400) + ']]></description>')
    + it('<media:thumbnail url="http://insecure.com/4.jpg"/>') + '</channel></rss>';
  const r = parseRss(x, 'A');
  assert.equal(r[0].img, 'https://img.a.com/1.jpg'); assert.equal(r[0].desc, 'Bitcoin rose & fell.');
  assert.equal(r[1].img, 'https://img.a.com/2.png'); assert.equal(r[1].desc, '');
  assert.equal(r[2].img, 'https://img.a.com/3.webp'); assert.ok(r[2].desc.length <= 400 && r[2].desc.startsWith('Text'));
  assert.equal(r[3].img, '');
});

test('Новини AI: запит із заголовком і описом просить переклад і стислий переказ українською', () => {
  const m = newsPrompt([{ title: 'BTC up', desc: 'ETF inflows hit record' }]);
  assert.match(m[0].content, /Ukrainian/); assert.match(m[0].content, /"tt"/); assert.match(m[0].content, /"ts"/);
  assert.ok(m[1].content.includes('BTC up') && m[1].content.includes('ETF inflows hit record'));
});

test('Новини AI: переклад заголовка й переказ — рядки з обмеженою довжиною, порожні відкидаються', () => {
  const r = parseScores(JSON.stringify([{ i: 0, s: 1, tag: 'btc', tt: '  Біткоїн росте ', ts: 'х'.repeat(900) }, { i: 1, s: 0, tt: 5, ts: '' }]), 2);
  assert.equal(r[0].tt, 'Біткоїн росте'); assert.equal(r[0].ts.length, 400);
  assert.equal(r[1].tt, undefined); assert.equal(r[1].ts, undefined);
});

test('newsWork: нові першими, плюс збережені без перекладу; з перекладом не чіпає', () => {
  const r = ['a', 'b', 'c', 'd'].map((id) => ({ id }));
  const have = [{ id: 'b', i18n: null }, { id: 'c', i18n: { uk: { t: 'x' } } }];
  const { nw, work } = newsWork(r, have, 25);
  assert.deepEqual(nw.map((x) => x.id), ['a', 'd']);
  assert.deepEqual(work.map((x) => x.id), ['a', 'd', 'b']);
  assert.deepEqual(newsWork(r, have, 2).work.map((x) => x.id), ['a', 'd']);
  assert.deepEqual(newsWork([], null).work, []);
  assert.equal(newsWork(r).work.length, 4);
});

test('newsWork: фото для збережених без фото — окремо від перекладу', () => {
  const r = [{ id: 'a', img: 'https://x/a.jpg' }, { id: 'b', img: '' }, { id: 'c', img: 'https://x/c.jpg' }];
  const have = [{ id: 'a', img: null, i18n: { uk: {} } }, { id: 'b', img: null }, { id: 'c', img: 'https://x/old.jpg' }];
  assert.deepEqual(newsWork(r, have).imgs, [{ id: 'a', img: 'https://x/a.jpg' }]);
});
