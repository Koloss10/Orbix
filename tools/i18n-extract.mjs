// Збирає українські фрагменти інтерфейсу для англійського словника: node tools/i18n-extract.mjs <тека проєкту> <шлях до acorn.mjs>
// Друкує JSON-масив фрагментів. Без перекладу — список того, чого немає у en.json: додайте третій аргумент із шляхом до словника.
import fs from 'node:fs';
import path from 'node:path';

const [root = '.', acornPath, dictPath] = process.argv.slice(2);
const { parse } = await import(path.resolve(acornPath));
const CYR = /[а-яіїєґ]/i, out = new Set();
const ENT = { '&nbsp;': '\u00a0', '&lt;': '<', '&gt;': '>', '&amp;': '&', '&quot;': '"', '&#39;': "'", '&mdash;': '—' };
const decode = s => s.replace(/&(nbsp|lt|gt|amp|quot|#39|mdash);/g, m => ENT[m]);
// межі фрагмента: теги, лапки атрибутів, переноси рядків; з країв знімаємо все, що не літера й не цифра
function add(text) {
    for (const part of String(text).split(/[<>"=\n\r|{}]/)) {
        if (!CYR.test(part)) continue;
        const s = decode(part).replace(/^[^\p{L}\d]+/u, '').replace(/[^\p{L}\d.!?%)»]+$/u, '');
        if (CYR.test(s)) out.add(s.replace(/[ \t]+/g, ' '));
    }
}
function walk(n) {
    if (!n || typeof n !== 'object') return;
    if (Array.isArray(n)) { n.forEach(walk); return; }
    if (n.type === 'Literal' && typeof n.value === 'string') add(n.value);
    else if (n.type === 'TemplateElement') add(n.value.cooked || '');
    for (const k of Object.keys(n)) if (k !== 'type' && k !== 'loc') walk(n[k]);
}
const files = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name)]));
for (const f of [...files(path.join(root, 'src/js')), ...files(path.join(root, 'supabase/functions'))]) {
    if (!/\.(m?js)$/.test(f) || /i18n|\/engine\.js$|docs\.js$/.test(f)) continue;
    walk(parse(fs.readFileSync(f, 'utf8'), { ecmaVersion: 'latest', sourceType: f.includes('functions') ? 'module' : 'script', allowReturnOutsideFunction: true }));
}
for (const f of files(path.join(root, 'supabase/functions'))) if (f.endsWith('.ts')) for (const m of fs.readFileSync(f, 'utf8').replace(/^\s*\/\/.*$/gm, '').matchAll(/"([^"\n]*)"|'([^'\n]*)'|`([^`]*)`/g)) add((m[1] || m[2] || m[3] || '').replace(/\$\{[^}]*\}/g, '\n'));
add(fs.readFileSync(path.join(root, 'src/orbix.template.html'), 'utf8').replace(/<!--[\s\S]*?-->/g, '').replace(/[\n\r]+\s*/g, ' ').replace(/</g, '\n<').replace(/>/g, '>\n'));
const have = dictPath ? JSON.parse(fs.readFileSync(dictPath, 'utf8')) : {};
console.log(JSON.stringify([...out].filter(k => !(k in have)).sort((a, b) => a.localeCompare(b, 'uk')), null, 0));
