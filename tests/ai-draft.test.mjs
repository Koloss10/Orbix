// Okavo AI: «Описати словами» — чернетка бота. Модель може повернути що завгодно: межі, перелік полів і типи тримає cleanDraft.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { cleanDraft, draftBot, SIGNALS } from '../supabase/functions/ai-assistant/draft.js';
const E = createRequire(import.meta.url)('./load-engine.js').loadEngine();
const base = { kind: 'dca', coin: 'SOL', side: 'long', timeframe: '1h', why: 'Бо так.' };

test('Чернетка DCA: відсотки стають частками, сигнали лише відомі', () => {
  const d = cleanDraft({ ...base, sum_usdt: 200, leverage: 2, signals: ['rsi', 'зло', 'bb', 'rsi'], signals_min: 1, orders: 5, step_pct: 2, size_mult: 1.3, tp_pct: 1.5, sl_pct: 6, assumed: ['таймфрейм'] });
  assert.deepEqual(d.config, { pair: 'SOL/USDT', d: 1, tf: 1, fut: 1, lev: 2, grd: 0, trd: 0, sg: ['rsi', 'bb'], k: 1, orders: 5, step: .02, mult: 1.3, tp: .015, sl: .06, trail: 0 });
  assert.equal(d.sum, 200); assert.deepEqual(d.fixed, []); assert.deepEqual(d.assumed, ['таймфрейм']);
});
test('Чернетка: небезпечні значення обрізаються, і про це сказано', () => {
  const d = cleanDraft({ ...base, leverage: 100, sl_pct: 0, orders: 999, sum_usdt: 1e9, size_mult: 5, signals: ['rsi'] });
  assert.equal(d.config.lev, 10); assert.equal(d.config.sl, .005); assert.equal(d.config.orders, 15); assert.equal(d.config.mult, 2); assert.equal(d.sum, 10000);
  assert.equal(d.fixed.length, 5);
});
test('Чернетка: зайві поля моделі не проходять, сміття — null', () => {
  const d = cleanDraft({ ...base, live: 1, _srv: true, connection_id: 'x', __proto__: { a: 1 } });
  for (const k of ['live', '_srv', 'connection_id', 'a']) assert.equal(k in d.config, false, k);
  for (const bad of [null, {}, { ...base, coin: '<img>' }, { ...base, side: 'constructor' }, { ...base, kind: 'x' }, { ...base, timeframe: 'toString' }]) assert.equal(cleanDraft(bad), null);
});
test('Чернетка грід-бота й трендового бота проходить перевірку рушія', () => {
  const g = cleanDraft({ ...base, kind: 'grid', side: 'neutral', grid_low_pct: 8, grid_high_pct: 8, grid_levels: 20, sl_pct: 5 }).config;
  assert.ok(!E.gridBad({ ...E.DEF, ...g, base: 100 }, 150));
  const t = cleanDraft({ ...base, kind: 'trend', timeframe: '5m' });
  assert.equal(t.config.trd, 1); assert.equal(t.config.tf, 4); assert.equal(t.fixed.length, 1);
});
test('Усі сигнали чернетки є в рушії', () => { for (const s of SIGNALS) assert.equal(typeof E.SIG[s], 'function', s); });
test('Виклик моделі: лише текст користувача, без виклику інструмента — пояснення, зіпсована чернетка — помилка', async () => {
  const run = (toolCalls, text = '') => { const sent = []; return { sent, p: draftBot({ message: 'купуй SOL', provider: { chat: async (q) => { sent.push(q); return { text, toolCalls, usage: { input: 1, output: 1 } }; } } }) }; };
  const ok = run([{ name: 'propose_bot', args: base }]);
  assert.equal((await ok.p).draft.config.pair, 'SOL/USDT'); assert.deepEqual(ok.sent[0].messages.slice(1), [{ role: 'user', content: 'купуй SOL' }]);
  assert.doesNotMatch(ok.sent[0].messages[0].content, /English/);
  const en = []; await draftBot({ message: 'buy SOL', lang: 'en', provider: { chat: async (q) => { en.push(q); return { text: 'x', toolCalls: [], usage: {} }; } } }); assert.match(en[0].messages[0].content, /Answer in English/);
  assert.deepEqual(await run([], 'Опишіть стратегію').p, { draft: null, text: 'Опишіть стратегію', usage: { input: 1, output: 1 } });
  await assert.rejects(run([{ name: 'propose_bot', args: {} }]).p, /точніше/);
});
test('Сервер: чернетка йде після входу, 2FA і ліміту; сторінка не створює бота сама', async () => {
  const s = await readFile(new URL('../supabase/functions/ai-assistant/index.ts', import.meta.url), 'utf8');
  const at = (x) => { const i = s.indexOf(x); assert.ok(i > 0, x); return i; };
  assert.ok(at('rpc("mfa_ok_now")') < at('ai_claim_daily_quota') && at('ai_claim_daily_quota') < at('if (asDraft)'));
  const f = await readFile(new URL('../src/js/account/19-ai-draft.js', import.meta.url), 'utf8');
  assert.doesNotMatch(f, /mkBot|bots\.push|\.insert\(|\.rpc\(|\.click\(/);
});
test('Форма: стоп трендового бота не губиться, коли його відкривають у конструкторі', async () => {
  const s = await readFile(new URL('../src/js/bots/14-builder-backtests.js', import.meta.url), 'utf8');
  assert.match(s, /\['ftsl','[^']+','_tsl',100\]/);
  assert.match(s, /function fill\(g,ex\)\{g=\{\.\.\.DEF,\.\.\.g,_tsl:\+g\.trd\?g\.sl:\.08\}/);
});
