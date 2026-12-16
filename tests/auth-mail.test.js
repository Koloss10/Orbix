// Підготовка до власної пошти (SMTP) і підтвердження адреси при реєстрації (docs/email-setup.md).
// Поки MAIL = 0, усе як у бета-тесті; кнопка «Надіслати лист ще раз» з'являється лише тоді, коли Supabase
// справді вимагає підтвердження (реєстрація без сесії або помилка «Email not confirmed»).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), vm = require('vm');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', 'src', 'js', f), 'utf8');
const ui = read('10-ui-helpers.js'), help = read('17-settings-profile-menu.js'), acc = read('18-cloud-auth-security.js');
const line = (s, re) => { const m = s.match(re); assert.ok(m, String(re)); return m[0]; };

test('За замовчуванням MAIL = 0: поведінка бета-тесту не змінюється, доки власник не налаштує SMTP', () => {
  assert.match(ui, /^const MAIL=0;$/m);
  // підказки «листи не надходять» показуються лише без пошти
  assert.match(acc, /'\+\(MAIL\?'':'<p class="mu"[^>]*>Бета-тест: листи/);
  assert.match(help, /'\+\(MAIL\?'[^']*підтвердити адресу/);
});

// confirmAsk у ізольованому контексті з підставними DOM і Supabase
function load(resendResult) {
  const btn = { disabled: false, onclick: null };
  const m = { isConnected: true, textContent: '', _html: '', set innerHTML(v) { this._html = v; }, get innerHTML() { return this._html; } };
  const calls = [];
  const ctx = vm.createContext({
    $: (s) => (s === '#arc' ? btn : null), RegExp, String, Object,
    esc: (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])),
    location: { origin: 'https://koloss10.github.io', pathname: '/Orbix/' },
    SB: { auth: { resend: async (o) => { calls.push(o); return resendResult; } } },
  });
  const src = [line(acc, /^const BETA_NOMAIL=.*$/m), line(acc, /^const AUTHM=.*$/m), line(acc, /^const authMsg=.*$/m), line(acc, /^const RURL=.*$/m), line(acc, /^const emMask=.*$/m), line(acc, /^function confirmAsk.*$/m)].join('\n');
  vm.runInContext(src + '\n;this.confirmAsk=confirmAsk', ctx);
  return { ctx, btn, m, calls };
}

test('Реєстрація без сесії: повідомлення й кнопка; лист ще раз — тип signup з адресою повернення сайту', async () => {
  const { ctx, btn, m, calls } = load({ error: null });
  ctx.confirmAsk(m, 'trader@example.com', 'Готово. Підтвердіть адресу <за посиланням>.');
  assert.match(m.innerHTML, /^Готово\. Підтвердіть адресу &lt;за посиланням&gt;\. <button class="b sm" id="arc">Надіслати лист ще раз<\/button>$/);
  await btn.onclick();
  assert.equal(btn.disabled, true);
  assert.deepEqual(JSON.parse(JSON.stringify(calls)), [{ type: 'signup', email: 'trader@example.com', options: { emailRedirectTo: 'https://koloss10.github.io/Orbix/' } }]);
  assert.match(m.textContent, /^Лист надіслано ще раз на tra…@example\.com\./);
});

test('Помилка повторного листа показується зрозуміло (ліміт листів)', async () => {
  const { ctx, btn, m } = load({ error: { message: 'email rate limit exceeded' } });
  ctx.confirmAsk(m, 'a@b.c', 'x');
  await btn.onclick();
  assert.equal(m.textContent, 'Ліміт листів вичерпано — увійдіть паролем.');
});

test('Вхід з непідтвердженою адресою веде до кнопки повторного листа', () => {
  assert.match(acc, /catch\(err\)\{if\(\/Email not confirmed\/i\.test\(\(err&&err\.message\)\|\|''\)\)confirmAsk\(m,e,authMsg\(err\)\)/);
  assert.match(acc, /if\(up&&!r\.data\.session\)\{confirmAsk\(m,e,/);
});
