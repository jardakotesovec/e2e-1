// What the code really hands each text, against the text an app really shows (round 6). For one app of one line:
//   node strict.js <app root> <en|en_US>
// Two blocks. OVERRIDE: a language's text in the app's own locale folder that has no English there, so it hides
// lib/pkp's text, with a name lib/pkp's English lacks. CALL: a call that names its values in place (PHP `__('key', [..])`
// or an event log entry's array, `{translate key=".." ..}`, `t('key', {..})`) and leaves out a name the text shown in
// English has. A call whose values are a variable is not judged; texts whose script fills them later show up here too.
const fs = require('fs'), path = require('path');
const [ROOT, EN] = process.argv.slice(2);
const {readPo} = require('../../issues/translated-texts-print-placeholder-codes/list.js');
const SKIP = /^(node_modules|vendor|\.git|cache|files|public|cypress|dist|build|docs|tests|datasets|locale|mocks)$/;
const walk = (d, out = []) => { for (const e of fs.readdirSync(d, {withFileTypes: true})) { if (SKIP.test(e.name)) continue; const p = path.join(d, e.name); if (e.isDirectory()) walk(p, out); else if (/\.(php|tpl|js|vue|blade)$/.test(p) && !/\.min\.js$|build(_frontend)?\.js$|stories\.js$/.test(p)) out.push(p); } return out; };
const names = (s) => new Set([...s.matchAll(/\{\$([^{}\s$]+)\}/gu)].map((m) => m[1]));
const load = (dir) => { const o = {}; if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.po'))) for (const [k, v] of Object.entries(readPo(path.join(dir, f)))) if (v.strs.some(Boolean)) o[k] = {t: v.strs.join(' | '), f: path.relative(ROOT, path.join(dir, f))}; return o; };
const lib = path.join(ROOT, 'lib/pkp/locale'), app = path.join(ROOT, 'locale');
const libEn = load(path.join(lib, EN)), appEn = load(path.join(app, EN));
for (const loc of fs.readdirSync(app).filter((l) => l !== EN && fs.statSync(path.join(app, l)).isDirectory())) for (const [k, v] of Object.entries(load(path.join(app, loc)))) {
    if (appEn[k] || !libEn[k]) continue;
    const en = names(libEn[k].t), odd = [...names(v.t)].filter((n) => !en.has(n));
    if (odd.length) console.log('OVERRIDE', v.f, k, odd.join(' '), '| lib/pkp English has:', [...en].join(' '));
}
const plugins = {};
const roots = (d) => { for (const e of fs.readdirSync(d, {withFileTypes: true})) if (e.isDirectory()) { const p = path.join(d, e.name); if (e.name === 'locale') Object.assign(plugins, load(path.join(p, EN))); else if (!/^(node_modules|vendor|\.git|lib)$/.test(e.name)) roots(p); } };
roots(path.join(ROOT, 'plugins'));
const shown = {...plugins, ...libEn, ...appEn};
/** The end of the bracket opened at i, quotes skipped. */
const close = (s, i) => { let d = 0, q = null; for (; i < s.length; i++) { const c = s[i]; if (q) { if (c === '\\') i++; else if (c === q) q = null; } else if (c === "'" || c === '"' || c === '`') q = c; else if ('([{'.includes(c)) d++; else if (')]}'.includes(c) && --d === 0) return i; } return -1; };
const rows = new Map();
const say = (file, s, i, k, given) => { const miss = [...names(shown[k].t)].filter((n) => !given.has(n)); if (miss.length) { const id = `${k} | ${miss.join(' ')}`; rows.set(id, [...(rows.get(id) || []), `${path.relative(ROOT, file)}:${s.slice(0, i).split('\n').length}`]); } };
for (const file of walk(ROOT)) {
    const s = fs.readFileSync(file, 'utf8');
    for (const m of s.matchAll(/(['"])([A-Za-z]\w*(?:\.[\w-]+)+)\1/g)) {
        const k = m[2]; if (!shown[k] || !names(shown[k].t).size) continue;
        const before = s.slice(Math.max(0, m.index - 400), m.index), after = s.slice(m.index + m[0].length);
        if (file.endsWith('.tpl')) {
            const open = before.lastIndexOf('{translate'); if (open < 0 || /\}/.test(before.slice(open).replace(/`[^`]*`/g, ''))) continue;
            const tag = before.slice(open) + after.slice(0, Math.max(0, after.indexOf('}') + 1) + 400);
            if (/params=/.test(tag.slice(0, 600))) continue;
            say(file, s, m.index, k, new Set([...tag.matchAll(/\b(\w+)=/g)].map((x) => x[1])));
        } else if (/(\b__|\bt|tk|trans|translate)\(\s*$/.test(before)) {
            const a = after.match(/^\s*,\s*(\[|array\(|\{)/);
            if (a) { const at = after.indexOf(a[1]) + a[1].length - 1, end = close(after, at); say(file, s, m.index, k, new Set([...after.slice(at, end + 1).matchAll(/['"]?(\w+)['"]?\s*(?:=>|:)|[{,]\s*(\w+)\s*(?=[,}])/g)].map((x) => x[1] || x[2]))); }
            else if (/^\s*,?\s*\)/.test(after)) say(file, s, m.index, k, new Set());
        } else if (/'message'\s*=>\s*(?:[^,;[\]]*[?:]\s*)?$/.test(before)) {
            let d = 0, i = m.index; for (; i > 0; i--) { if (')]'.includes(s[i])) d++; else if ('(['.includes(s[i]) && d-- === 0) break; }
            say(file, s, m.index, k, new Set([...s.slice(i, close(s, i) + 1).matchAll(/'(\w+)'\s*=>/g)].map((x) => x[1])));
        }
    }
}
for (const [id, at] of rows) console.log('CALL', id, '|', [...new Set(at)].slice(0, 3).join(' '));
