// U57 claim check, chunk I1222: the list. Every translated text (msgstr) of a line's checkouts that carries a
// placeholder ("{$name}") the English text of the same key does not carry: lib/pkp, each app, the bundled plugins.
// No browser, no lock:
//   node shared/playwright/checks/U57/I1222/placeholders.js                 # main (checkouts/)
//   node shared/playwright/checks/U57/I1222/placeholders.js stable-3_5_0    # checkouts/stable-3_5_0/
// Output: .reports/U57/ccI1222/placeholders-<line>.json (every row) and a summary on the console.
//
// A row's `kind`:
//   renamed     the text carries a name the English lacks AND leaves out one the English has (the value is lost,
//               the code is shown)
//   added       it carries a name the English lacks and leaves none out (a code more)
//   broken      the right name in a code that no longer reads "{$name}" ("{$name)", "{ $name}", "{$ name}", "$name}")
// `passed` (a hint, not a proof): the name is given a value within 600 characters of a use of the key in the app's
// PHP, templates or scripts, or, for an email text, is a variable some mailable declares; such a text may be filled
// after all, so the summary leaves it out.
// `used`: the key's name stands in the app's code, or, for an email text, in its registry/emailTemplates.xml; an unused
// one is a leftover, or a key the code puts together (the list cannot tell). The last block of the summary counts the
// texts that lose a value (renamed or broken, not `passed`) and are used: the number a report quotes.
// A placeholder only left out is not listed. A key the English files do not have is skipped (`orphans` counts them).
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '../../../../..');
const LINE = process.argv[2] || 'main';
const CO = path.join(ROOT, 'checkouts', LINE === 'main' ? '' : LINE);
const OUT = path.join(ROOT, '.reports/U57/ccI1222', `placeholders-${LINE}.json`);
const APPS = ['ojs', 'omp', 'ops'];

/** A gettext file as {key: [msgstr, …]}; obsolete (#~) and fuzzy-marked entries as the app's loader sees them. */
function readPo(file) {
    const out = {};
    let id = null, strs = [], cur = null, fuzzy = false, nextFuzzy = false;
    const un = (s) => s.replace(/\\(.)/g, (m, c) => ({n: '\n', t: '\t', r: '\r'}[c] || c));
    const flush = () => { if (id) out[id] = {strs, fuzzy}; id = null; strs = []; cur = null; };
    for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
        let m;
        if (/^#,.*\bfuzzy\b/.test(line)) { nextFuzzy = true; continue; }
        if (/^#/.test(line)) continue;
        if ((m = line.match(/^msgid\s+"(.*)"\s*$/))) { flush(); id = un(m[1]); cur = 'id'; fuzzy = nextFuzzy; nextFuzzy = false; }
        else if ((m = line.match(/^msgid_plural\s+"(.*)"\s*$/))) cur = 'plural';
        else if ((m = line.match(/^msgstr(?:\[(\d+)\])?\s+"(.*)"\s*$/))) { strs.push(un(m[2])); cur = 'str'; }
        else if ((m = line.match(/^"(.*)"\s*$/))) { if (cur === 'id') id += un(m[1]); else if (cur === 'str') strs[strs.length - 1] += un(m[1]); }
    }
    flush();
    return out;
}
const names = (s) => new Set([...s.matchAll(/\{\$([^{}\s$]+)\}/gu)].map((m) => m[1]));
// Codes that no longer read "{$name}": a space in them, a bracket missing or wrong.
const nearCodes = (s) => [...s.matchAll(/\{\s*\$\s*[^{}<>\n]{0,40}[})\]]?|\$[A-Za-z]+\}/gu)].map((m) => m[0]).filter((c) => !/^\{\$[^{}\s$]+\}$/u.test(c));
const bare = (code) => code.replace(/[{}$()[\]]/g, '').trim();

/** The folders that hold per-language folders: a "locale" folder with an "en" one. */
function localeRoots(dir, out = []) {
    for (const e of fs.readdirSync(dir, {withFileTypes: true})) {
        if (!e.isDirectory() || ['node_modules', 'vendor', '.git', 'cache', 'files', 'public', 'cypress', 'tests', 'ui-library'].includes(e.name)) continue;
        const p = path.join(dir, e.name);
        if (e.name === 'locale' && fs.existsSync(path.join(p, 'en'))) out.push(p);
        else localeRoots(p, out);
    }
    return out;
}
function sources(dir, out = []) {
    for (const e of fs.readdirSync(dir, {withFileTypes: true})) {
        if (['node_modules', 'vendor', '.git', 'cache', 'files', 'public', 'cypress', 'locale', 'dist', 'build', 'docs', 'tests'].includes(e.name)) continue;
        const p = path.join(dir, e.name);
        if (e.isDirectory()) sources(p, out);
        else if (/\.(php|tpl|js|vue|xml|blade)$/.test(e.name) && !/\.min\.js$|build(_frontend)?\.js$/.test(e.name)) out.push(p);
    }
    return out;
}
const poFiles = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.po')) : []);

if (require.main === module) main();
module.exports = {readPo};

function main() {
const rows = [], orphans = {}, seen = new Map(), versions = {};
let texts = 0;
for (const app of APPS) {
    const root = path.join(CO, app);
    const git = (d) => require('child_process').execFileSync('git', ['-C', d, 'log', '-1', '--format=%h %cs'], {encoding: 'utf8'}).trim();
    versions[app] = {app: git(root), lib: git(path.join(root, 'lib/pkp'))};
    const files = sources(root);
    const code = files.map((f) => fs.readFileSync(f, 'utf8'));
    const mailVars = new Set(code.filter((c, i) => /classes\/mail\//.test(files[i])).flatMap((c) => [...c.matchAll(/(?:const|static)[^=;\n]*=\s*'([a-z][A-Za-z]+)'|'([a-z][A-Za-z]+)'\s*=>/g)].map((m) => m[1] || m[2])));
    const templates = new Set([...fs.readFileSync(path.join(root, 'registry/emailTemplates.xml'), 'utf8').matchAll(/(?:subject|body|name)="([^"]+)"/g)].map((m) => m[1]));
    const uses = new Map();
    const usesOf = (key) => {
        if (!uses.has(key)) {
            const w = [];
            for (const c of code) for (let i = c.indexOf(key); i >= 0; i = c.indexOf(key, i + 1)) if (!/[\w.]/.test(c[i + key.length] || '')) w.push(c.slice(Math.max(0, i - 200), i + key.length + 600));
            uses.set(key, w);
        }
        return uses.get(key);
    };
    for (const dir of localeRoots(root)) {
        const rel = path.relative(root, dir);
        const area = rel.startsWith('lib/pkp/locale') ? 'lib/pkp' : rel === 'locale' ? app : rel.replace(/\/locale$/, '');
        const english = {};
        for (const f of poFiles(path.join(dir, 'en'))) for (const [k, v] of Object.entries(readPo(path.join(dir, 'en', f)))) english[k] = v.strs;
        for (const loc of fs.readdirSync(dir).filter((l) => l !== 'en' && fs.statSync(path.join(dir, l)).isDirectory())) {
            for (const f of poFiles(path.join(dir, loc))) {
                for (const [key, {strs, fuzzy}] of Object.entries(readPo(path.join(dir, loc, f)))) {
                    if (!strs.some((s) => s)) continue;
                    if (!english[key]) { if (strs.some((s) => names(s).size)) orphans[loc] = (orphans[loc] || 0) + 1; continue; }
                    texts++;
                    const en = new Set(english[key].flatMap((s) => [...names(s)]));
                    const has = new Set(strs.flatMap((s) => [...names(s)]));
                    const alien = [...has].filter((n) => !en.has(n));
                    const missing = [...en].filter((n) => !strs.some((s) => s && names(s).has(n)));
                    const near = strs.flatMap(nearCodes);
                    if (!alien.length && !(near.length && missing.length)) continue;
                    const isMail = /^emails\./.test(key) || f === 'emails.po';
                    const windows = usesOf(key);
                    const passed = alien.filter((n) => (isMail ? mailVars.has(n) : /^[\w]+$/.test(n) && windows.some((w) => new RegExp(`\\b${n}['"]?\\s*(=>|=(?!=)|:)`).test(w))));
                    const row = {area, apps: [app], locale: loc, file: f, key, kind: !alien.length ? (near.every((c) => /[\s]/.test(c) && /\}$/.test(c) && !en.has(bare(c))) ? 'renamed' : 'broken') : missing.length ? 'renamed' : 'added', mail: isMail, alien, missing, near, passed,
                        how: [...alien, ...(missing.length ? near.map(bare) : [])].some((n) => /[^\x00-\x7f]/.test(n)) ? 'other alphabet or accents' : alien.some((n) => [...en].some((e) => e.toLowerCase() === n.toLowerCase())) ? 'capitals' : !alien.length ? 'spacing or bracket' : 'other name', used: isMail ? templates.has(key) : windows.length > 0, fuzzy: fuzzy || undefined, en: english[key].join(' | '), text: strs.join(' | ')};
                    const id = [area, loc, f, key, row.text].join(' ');
                    if (seen.has(id)) { const o = seen.get(id); o.apps.push(app); o.used = o.used || row.used; continue; }
                    seen.set(id, row);
                    rows.push(row);
                }
            }
        }
    }
}
fs.mkdirSync(path.dirname(OUT), {recursive: true});
fs.writeFileSync(OUT, JSON.stringify({line: LINE, versions, textsCompared: texts, orphans, rows}, null, 1));

const table = (list, by) => Object.entries(list.reduce((a, r) => { const k = by(r); a[k] = (a[k] || 0) + 1; return a; }, {})).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(', ');
const lost = rows.filter((r) => r.kind === 'broken' || !r.alien.length || r.alien.some((n) => !r.passed.includes(n)));
console.log(LINE, JSON.stringify(versions));
console.log('rows', rows.length, '| by kind:', table(rows, (r) => r.kind), '| a code nothing seems to fill:', lost.length, `(emails ${lost.filter((r) => r.mail).length}, interface ${lost.filter((r) => !r.mail).length})`);
console.log('  by how:', table(lost, (r) => r.how), '| fuzzy', lost.filter((r) => r.fuzzy).length, '| key used in the code:', table(lost, (r) => String(r.used)), '| value lost (renamed or broken):', lost.filter((r) => r.kind !== 'added').length);
console.log('  by area:', table(lost, (r) => (r.area.startsWith('plugins') || r.area.startsWith('lib/pkp/plugins') ? `plugins(${r.apps.join('+')})` : r.area)));
console.log('  by language:', table(lost, (r) => r.locale));
for (const area of ['lib/pkp', ...APPS]) console.log(`  ${area} by language:`, table(lost.filter((r) => r.area === area), (r) => r.locale));
const live = lost.filter((r) => r.kind !== 'added' && r.used);
console.log(`USED, A VALUE LOST: ${live.length} texts, ${new Set(live.map((r) => r.key)).size} keys, ${new Set(live.map((r) => r.locale)).size} languages, ${live.filter((r) => r.mail).length} of them emails`);
console.log('  where the text lives:', table(live, (r) => (r.area.includes('plugins') ? 'plugins' : r.area)));
console.log('  reached by an install of:', APPS.map((a) => { const l = live.filter((r) => r.apps.includes(a)); return `${a} ${l.length} in ${new Set(l.map((r) => r.locale)).size} languages`; }).join(', '));
for (const a of APPS) console.log(`  ${a} by language:`, table(live.filter((r) => r.apps.includes(a)), (r) => r.locale));
}
