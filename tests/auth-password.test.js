// Правило пароля (16.12.2026, рішення власника): від 8 символів, латинські літери й цифри, як у налаштуваннях Supabase.
// Інтерфейс перевіряє його до запиту, а відмову Supabase перекладає тим самим текстом.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), vm = require('vm');

const acc = fs.readFileSync(path.join(__dirname, '..', 'src', 'js', '18-cloud-auth-security.js'), 'utf8');
const line = (re) => { const m = acc.match(re); assert.ok(m, String(re)); return m[0]; };
const ctx = vm.createContext({ RegExp, String });
vm.runInContext([/^const PWRULE=.*$/m, /^const pwOk=.*$/m, /^const BETA_NOMAIL=.*$/m, /^const AUTHM=.*$/m, /^const authMsg=.*$/m].map(line).join('\n')
  + '\n;this.pwOk=pwOk;this.authMsg=authMsg;this.PWRULE=PWRULE', ctx);

test('pwOk: від 8 символів, хоча б одна латинська літера й одна цифра', () => {
  for (const p of ['okavo2026', 'A1b2c3d4', 'пароль-abc-1']) assert.equal(ctx.pwOk(p), true, p);
  for (const p of ['abc1', 'abcdefgh', '12345678', 'пароль12345', '']) assert.equal(ctx.pwOk(p), false, p);
});

test('Відмову Supabase через слабкий пароль показано українською тим самим правилом', () => {
  for (const m of ['Password should contain at least one character of each: abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ, 0123456789',
    'Password should be at least 8 characters.', 'weak_password']) assert.equal(ctx.authMsg({ message: m }), ctx.PWRULE, m);
  assert.match(ctx.PWRULE, /8 символів/);
});

test('Реєстрація й новий пароль перевіряють правило, вхід — ні (старі паролі працюють)', () => {
  assert.match(acc, /if\(!e\|\|\(up\?!pwOk\(p\):p\.length<6\)\)/);
  assert.match(acc, /async function setPw\(p,p2,m,ok\)\{if\(!pwOk\(p\)\)\{m\.textContent=PWRULE;return\}/);
});
