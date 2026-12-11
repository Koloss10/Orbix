// Сигнали TradingView (v55): розбір тексту сповіщення, формат токена, SHA-256 як у базі.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseTv, sha256Hex, TOKEN } from '../supabase/functions/tv-hook/logic.js';

test('Текст і JSON сповіщення', () => {
  assert.equal(parseTv('buy'), 'long'); assert.equal(parseTv(' SELL '), 'short'); assert.equal(parseTv('close'), 'close');
  assert.equal(parseTv('{"action":"buy"}'), 'long'); assert.equal(parseTv('{"action":"exit"}'), 'close');
  assert.equal(parseTv('{"side":"short"}'), 'short');
  assert.equal(parseTv('hello'), null); assert.equal(parseTv('{bad json'), null); assert.equal(parseTv(''), null);
});

test('Токен: 48 hex; хеш — 64 hex, як encode(digest(…, sha256), hex) у базі', async () => {
  assert.ok(TOKEN.test('a'.repeat(48))); assert.ok(!TOKEN.test('a'.repeat(47))); assert.ok(!TOKEN.test('G'.repeat(48)));
  assert.equal(await sha256Hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});
