// Мова інтерфейсу. Основна — українська: сторінка нею написана, і без вибору власника тут нічого не відбувається.
// Англійська вмикається в «Налаштування» (okavoLang.set('en')): словник en.json завантажується лише тоді й перекладає готову сторінку
// (текст, підказки, написи на графіках), а далі — кожну її зміну. Введене в поля не чіпаємо.
(function () {
    'use strict';

    const KEY = 'okavo_pilot_lang_v1', ATTRS = ['title', 'aria-label', 'placeholder', 'alt', 'label', 'data-label'], SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'NOSCRIPT']);
    const HIDE_MS = 2500;                                  // довше сторінку не ховаємо, навіть якщо словник не прийшов
    let lang = 'uk';
    try { if (localStorage.getItem(KEY) === 'en') lang = 'en'; } catch (e) { /* сховище вимкнено — українська */ }
    let tr = null;
    window.okavoLang = {
        get: () => lang,
        tr: s => (tr ? tr.translate(s) : String(s)),       // переклад рядка (пошук знаходить розділи й англійською)
        set(v) { try { localStorage.setItem(KEY, v === 'en' ? 'en' : 'uk'); } catch (e) { return false; } location.reload(); return true; }
    };
    if (lang !== 'en') return;

    const html = document.documentElement;
    html.lang = 'en'; html.classList.add('i18n-wait');
    const show = () => html.classList.remove('i18n-wait');
    setTimeout(show, HIDE_MS);

    const own = el => !!(el && el.closest && el.closest('[translate="no"]'));          // тексти користувача й відповіді AI
    const text = n => { if (!SKIP.has(n.parentNode && n.parentNode.nodeName) && tr.has(n.data) && !own(n.parentNode)) { const v = tr.translate(n.data); if (v !== n.data) n.data = v; } };
    const attrs = el => { for (const a of ATTRS) { const v = el.getAttribute(a); if (v && tr.has(v)) { const t = tr.translate(v); if (t !== v) el.setAttribute(a, t); } } };
    function tree(node) {
        if (node.nodeType === 3) { text(node); return; }
        if (node.nodeType !== 1 || SKIP.has(node.nodeName)) return;
        attrs(node);
        const w = document.createTreeWalker(node, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
        while (w.nextNode()) { const n = w.currentNode; if (n.nodeType === 3) text(n); else attrs(n); }
    }

    function patch() {
        const C = CanvasRenderingContext2D.prototype;
        for (const name of ['fillText', 'strokeText', 'measureText']) { const f = C[name]; C[name] = function (t, ...rest) { return f.call(this, tr.translate(t), ...rest); }; }
        for (const name of ['confirm', 'prompt']) { const f = window[name].bind(window); window[name] = (m, ...rest) => f(tr.translate(m), ...rest); }
        for (const name of ['toLocaleString', 'toLocaleDateString', 'toLocaleTimeString']) {
            const f = Date.prototype[name]; Date.prototype[name] = function (l, o) { return f.call(this, l === 'uk-UA' ? 'en-GB' : l, o); };
        }
    }

    const ready = new Promise(ok => (document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', ok, { once: true }) : ok()));
    Promise.all([fetch('i18n/en.json').then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }), ready]).then(([dict]) => {
        tr = window.I18nCore.create(dict);
        patch(); tree(document.body); document.title = tr.translate(document.title);
        new MutationObserver(list => list.forEach(m => {
            if (m.type === 'childList') m.addedNodes.forEach(tree); else if (m.type === 'characterData') text(m.target); else attrs(m.target);
        })).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
        window.dispatchEvent(new Event('resize'));          // графіки перемальовуються вже з англійськими написами
        show();
    }).catch(e => { console.warn('English dictionary was not loaded:', e.message); show(); });
})();
