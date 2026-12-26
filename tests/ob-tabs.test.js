// Вкладки з наборами стаканів і зв'язані групи (07-ob-tabs.js)
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const E = require('./load-engine').loadEngine();
const J = v => JSON.parse(JSON.stringify(v));
const B = 'BTC/USDT', H = 'ETH/USDT', S = 'SOL/USDT', D = 'DOGE/USDT';

test('Перше відкриття: одна вкладка з тим, що вже на екрані', () => {
  assert.deepEqual(J(E.obtSan(null, B, [H])), { c: 0, L: [{ n: 'Основні', m: B, x: [H] }] });
  assert.deepEqual(J(E.obtSan('не json', B, [])), { c: 0, L: [{ n: 'Основні', m: B, x: [] }] });
});

test('Збережене: зіпсовані пари й дублікати відкидаються, поточна вкладка дорівнює екрану', () => {
  const T = J(E.obtSan({ c: 1, L: [{ n: 'А', m: B, x: [H, H, B, '<img>', 5] }, { n: '', m: S, x: 'x' }, { n: 'без пари' }, null] }, D, [S]));
  assert.deepEqual(T, { c: 1, L: [{ n: 'А', m: B, x: [H] }, { n: 'Набір 2', m: D, x: [S] }] });
  assert.equal(E.obtSan({ c: 99, L: [{ n: 'А', m: B }] }, B, []).c, 0);
});

test('Додати, перейменувати, видалити: інші вкладки не змінюються', () => {
  const T0 = E.obtSan(null, B, [H]), T1 = E.obtAdd(T0), T2 = E.obtPut(T1, S, [D]);
  assert.deepEqual(J(T2), { c: 1, L: [{ n: 'Основні', m: B, x: [H] }, { n: 'Набір 2', m: S, x: [D] }] });
  assert.equal(T0.L.length, 1);
  assert.equal(E.obtRen(T2, 1, '  Меми  ').L[1].n, 'Меми');
  assert.equal(E.obtRen(T2, 1, '   ').L[1].n, 'Набір 2');
  assert.equal(E.obtRen(T2, 1, 'я'.repeat(50)).L[1].n.length, 24);
  assert.deepEqual(J(E.obtDel(T2, 1)), { c: 0, L: [{ n: 'Основні', m: B, x: [H] }] });
  assert.equal(E.obtDel(T0, 0), T0);
  const T3 = E.obtAdd(T2);
  assert.equal(E.obtDel({ ...T3, c: 0 }, 0).c, 0);
  assert.equal(E.obtDel(T3, 0).c, 1);
  let M = T0; for (let i = 0; i < 20; i++) M = E.obtAdd(M);
  assert.equal(M.L.length, 8); assert.equal(new Set(M.L.map(t => t.n)).size, 8);
});

test('Групи: лише 1–4, партнери — пари тієї самої групи серед відкритих', () => {
  const G = J(E.lkSan({ [B]: 1, [H]: 1, [S]: 2, [D]: 9, bad: 1 }));
  assert.deepEqual(G, { [B]: 1, [H]: 1, [S]: 2 });
  assert.deepEqual(J(E.lkMates(G, [B, H, S, D], B)), [H]);
  assert.deepEqual(J(E.lkMates(G, [B, S], B)), []);
  assert.deepEqual(J(E.lkMates(G, [B, H, D], D)), []);
});
