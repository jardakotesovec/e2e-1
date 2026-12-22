// The English texts of a line's checkouts whose "{$name}" nothing in the code gives a value (a hint for a reader, not a
// proof): for a plain text, no "name =>", "name=" or "name:" within 900 characters after a use of its key; for an email
// text, the name in quotes nowhere in the app's PHP. Round 6 looked for wrong names in English itself, which every
// comparison with English misses.   node enfilled.js <checkouts dir of the line> <en|en_US>
const fs = require('fs'), path = require('path');
const [CO, EN] = process.argv.slice(2);
const SKIP = /^(node_modules|vendor|\.git|cache|files|public|cypress|dist|build|docs|tests|datasets)$/;
const walk = (d, f, out = []) => { for (const e of fs.readdirSync(d, {withFileTypes: true})) { if (SKIP.test(e.name)) continue; const p = path.join(d, e.name); if (e.isDirectory()) walk(p, f, out); else if (f(p)) out.push(p); } return out; };
const un = (s) => s.replace(/\\(.)/g, (m, c) => ({n: '\n', t: '\t'}[c] || c));
const po = (t) => { const o = {}; let k = null, v = null; for (const l of t.split('\n')) { let m; if ((m = l.match(/^msgid "(.*)"/))) { k = un(m[1]); v = null; } else if ((m = l.match(/^msgstr(?:\[\d\])? "(.*)"/))) { v = o[k] = (o[k] || '') + un(m[1]); } else if ((m = l.match(/^"(.*)"/)) && v !== null) o[k] += un(m[1]); else if (m && k !== null) k += un(m[1]); } return o; };
const seen = new Map();
for (const app of ['ojs', 'omp', 'ops']) {
    const root = path.join(CO, app);
    const all = walk(root, (p) => /\.(php|tpl|js|vue|xml|blade|po)$/.test(p) && !/\.min\.js$|build(_frontend)?\.js$/.test(p));
    const code = all.filter((p) => !p.endsWith('.po')).map((p) => fs.readFileSync(p, 'utf8'));
    const text = code.join('\n\u0000');
    const quoted = new Set([...text.matchAll(/['"](\w+)['"]/g)].map((m) => m[1]));
    const idx = new Map();
    for (const m of text.matchAll(/[A-Za-z][\w]*(?:\.[\w-]+)+/g)) { if (!idx.has(m[0])) idx.set(m[0], []); idx.get(m[0]).push(m.index); }
    for (const f of all.filter((p) => p.includes(`/locale/${EN}/`))) for (const [k, v] of Object.entries(po(fs.readFileSync(f, 'utf8')))) {
        const ns = [...new Set([...v.matchAll(/\{\$(\w+)\}/g)].map((m) => m[1]))], at = idx.get(k);
        const odd = v.replace(/\{\$\w+\}/g, '').match(/\{\s*\$[^}]*\}?|\$\w+\}|(?<!\{)\{[A-Za-z]+\}(?!\})/g);
        if (!ns.length && !odd) continue;
        const mail = /^emails\./.test(k); if (!at) continue;
        const bad = ns.filter((n) => mail ? !quoted.has(n) : !at.some((i) => new RegExp(`\\b${n}['"]?\\]?\\s*(=>|=(?!=)|:|,|\\))`).test(text.slice(Math.max(0, i - 500), i + 900))));
        if (bad.length || odd) { const id = `${path.relative(root, f)} ${k} | ${bad.join(' ')}${odd ? ` ODD ${odd.join(' ')}` : ''}`; seen.set(id, [...(seen.get(id) || []), app]); }
    }
}
for (const [id, a] of seen) console.log(a.join('+'), id);
