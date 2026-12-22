// Writes the fix of docs/issues/U57-A18-translated-texts-print-placeholder-codes.md, one diff per app root: the corrected
// translation files, the unit test that compares a translation's placeholders with the English text's, and the migration
// that corrects the default emails a site has stored (the PHP is in files/). No browser, no lock; it reads the committed
// files (git archive HEAD), never the working tree. The list of the same line first, then this; stable-3_5_0 before
// main, whose migration also holds the corrections of the emails 3.5 stores:
//   node shared/playwright/checks/issues/translated-texts-print-placeholder-codes/list.js [main|stable-3_5_0]
//   node shared/playwright/checks/issues/translated-texts-print-placeholder-codes/correct.js [main|stable-3_5_0] [out dir]
//
// Only the codes change, never a translated word:
//   1. a malformed code whose name, spaces and capitals apart, is one the English text of the key has is written "{$name}";
//   2. in a text the list says loses a value, a code the English text lacks is given the English name it stands for: the
//      one names.js gives, or the only one missing where only one is missing.
//   3. the one code the English text has wrong itself (names.js ENGLISH) is corrected there and where it was copied.
// A text no rule settles (a sentence written for an older English text) is marked "#, fuzzy", which puts it before a
// translator on Weblate, and printed as "left".
const fs = require('fs');
const os = require('os');
const path = require('path');
const {execFileSync} = require('child_process');
const {readPo} = require('./list');
const {MAP, FILLED, ENGLISH} = require('./names');
const ROOT = path.resolve(__dirname, '../../../../..');
const LINE = process.argv[2] || 'main';
const OUT = path.resolve(process.argv[3] || path.join(ROOT, '.reports/issues/placeholder-codes', LINE));
const CO = path.join(ROOT, 'checkouts', LINE === 'main' ? '' : LINE);
const LIST = JSON.parse(fs.readFileSync(path.join(ROOT, `.reports/issues/placeholder-codes/list-${LINE}.json`), 'utf8')).rows;
const APPS = ['ojs', 'omp', 'ops'];
const git = (d, ...a) => execFileSync('git', ['-C', d, ...a], {encoding: 'utf8', maxBuffer: 1 << 30});

const good = /\{\$([^{}\s$]+)\}/gu;
const names = (s) => [...s.matchAll(good)].map((m) => m[1]);
const squash = (n) => n.replace(/[\s\\_-]/g, '').toLowerCase();

/** Every code of a text that is not a clean "{$name}": where it stands, the name in it, the text to keep after it. */
function malformed(text, en) {
    const out = [];
    const taken = (i) => out.some((c) => i >= c.at && i < c.end);
    const add = (m, name, extra = {}) => { if (!taken(m.index)) out.push({at: m.index, end: m.index + m[0].length, code: m[0], name, tail: '', ...extra}); };
    // "{$ name}", "{ $name}", "{$line Number}", "{$name }"
    for (const m of text.matchAll(/\{\{\s*\$\s*([^{}<>"$\n]{1,40}?)\s*\}\}|\{\s*\$\s*([^{}<>"$\n]{1,40}?)\s*\}/gu)) if (!/^\{\$[^{}\s$\\]+\}$/u.test(m[0])) add(m, m[1] ?? m[2]);
    // the quotation mark inside the bracket, escaped as the file has it
    for (const m of text.matchAll(/\{\$([A-Za-z]+)(\\")\}/g)) add(m, m[1], {tail: m[2]});
    // "$name}" without its opening bracket
    for (const m of text.matchAll(/(?<![{\s]\s*)\$([A-Za-z]+)\}|(?<!\{)(?<=^|\s)\$([A-Za-z]+)\}/g)) add(m, m[1] || m[2]);
    // "{name}", "{{name}}", "{name$}": only a name the English text has
    for (const m of text.matchAll(/\{\{?\$?\s*([A-Za-z]+)\s*\$?\}?\}/g)) if (!/^\{\$[A-Za-z]+\}$/.test(m[0]) && en.includes(m[1])) add(m, m[1]);
    // "{$name)" and "{$name" with no closing bracket; the letters right after the name may be a word ("{$attributeは")
    for (const m of text.matchAll(/\{\s*\$\s*(\p{L}+)(\))?/gu)) {
        if (taken(m.index) || text[m.index + m[0].length] === '}') continue;
        if (/^\{\$[^{}\s$]+\}/u.test(text.slice(m.index))) continue;
        const ascii = m[1].match(/^[A-Za-z]*/)[0];
        if (ascii !== m[1] && en.includes(ascii)) { m[0] = m[0].slice(0, m[0].lastIndexOf(m[1]) + ascii.length); m[1] = ascii; m[2] = undefined; }
        const before = text.slice(0, m.index);
        const open = (before.match(/\(/g) || []).length - (before.match(/\)/g) || []).length;
        add(m, m[1], {tail: m[2] && open > 0 ? ')' : '', open: true});
    }
    return out.sort((a, b) => a.at - b.at);
}

function plan(row, key, locale, text, english) {
    const en = [...new Set(english.flatMap(names))];
    const map = {...(MAP['*'] || {}), ...(MAP[key] || {}), ...(MAP[`${locale} ${key}`] || {})};
    const edits = [], left = [];
    const byForm = (n) => en.find((e) => e === n) || en.find((e) => squash(e) === squash(n));
    const filled = FILLED[key] || [];
    const aliens = row ? [...text.matchAll(good)].filter((m) => row.alien.includes(m[1]) && !filled.includes(m[1]) && (!row.apps.every((a) => row.filled[a].includes(m[1])) || m[1] in map)).map((m) => ({at: m.index, end: m.index + m[0].length, code: m[0], name: m[1], tail: ''})) : [];
    for (const m of text.matchAll(good)) if (m[1] in (ENGLISH[key] || {})) aliens.push({at: m.index, end: m.index + m[0].length, code: m[0], name: m[1], tail: ''});
    const bad = malformed(text, en);
    const codes = [...bad, ...aliens.filter((a) => !bad.some((c) => a.at < c.end && c.at < a.end))];
    const have = new Set(names(text).filter((n) => en.includes(n)));
    for (const c of codes) { const t = byForm(c.name); if (t) have.add(t); }
    for (const c of codes) if (typeof map[c.name] === 'string' && en.includes(map[c.name])) have.add(map[c.name]);
    const unsettled = new Set(codes.filter((c) => !byForm(c.name) && !(c.name in map)).map((c) => c.name));
    const missing = en.filter((n) => !have.has(n));
    for (const c of codes) {
        let to = byForm(c.name) ?? map[c.name];
        if (to === undefined && row && unsettled.size === 1 && missing.length === 1) to = missing[0];
        if (to === undefined || to === null) { left.push(c.code); continue; }
        if (to.cut) { edits.push({...c, at: text[c.at - 1] === '-' ? c.at - 1 : c.at, to: ''}); continue; }
        edits.push({...c, to: `{$${to}}${c.tail}`, beyond: !en.includes(to)});
    }
    return {edits, left, missing};
}

/** Applies a file's edits to its raw lines; a code split over two lines is joined on the first. */
function rewrite(file, english, rowsOf, locale, log) {
    const lines = fs.readFileSync(file, 'utf8').split('\n');
    let key = null, changed = false;
    const mark = new Set();
    for (let i = 0; i < lines.length; i++) {
        const id = lines[i].match(/^msgid\s+"(.*)"\s*$/);
        if (id) { key = id[1]; for (let j = i + 1; /^"/.test(lines[j] || ''); j++) key += lines[j].match(/^"(.*)"/)[1]; continue; }
        if (!key || !english[key] || !/^msgstr(\[\d+\])?\s+"/.test(lines[i])) continue;
        const seg = [];
        for (let j = i; j === i || /^"/.test(lines[j] || ''); j++) { const m = lines[j].match(/^(msgstr(?:\[\d+\])?\s+)?"(.*)"(\s*)$/); seg.push({j, pre: m[1] || '', t: m[2]}); }
        const text = seg.map((s) => s.t).join('');
        const row = rowsOf.get(key);
        const {edits, left, missing} = plan(row, key, locale, text, english[key]);
        if (left.length) mark.add(key);
        if (left.length) log.left.push({key, left, missing, listed: !!row, text, english: english[key].join(' | ')});
        for (const e of edits.sort((a, b) => b.at - a.at)) {
            let off = 0, first = true;
            for (const s of seg) {
                const a = Math.max(e.at - off, 0), b = Math.min(e.end - off, s.len ?? s.t.length);
                const len = s.len ?? s.t.length;
                if (e.at < off + len && e.end > off) { s.edits = [...(s.edits || []), [a, b, first ? e.to : '']]; first = false; }
                off += len;
            }
            log.done.push({key, from: e.code, to: e.to, beyond: e.beyond});
        }
        for (const s of seg) {
            if (!s.edits) continue;
            for (const [a, b, to] of s.edits) s.t = s.t.slice(0, a) + to + s.t.slice(b); // right to left
            lines[s.j] = !s.t && !s.pre ? null : `${s.pre}"${s.t}"`;
            changed = true;
        }
        i = seg[seg.length - 1].j;
    }
    const out = [];
    for (const l of lines) {
        const id = (l || '').match(/^msgid\s+"(.+)"\s*$/);
        if (id && mark.has(id[1])) {
            let c = out.length;
            while (/^#/.test(out[c - 1] || '')) c--;
            if (!out.slice(c).some((x) => /^#,.*\bfuzzy\b/.test(x))) { out.push('#, fuzzy'); changed = true; }
        }
        if (l !== null) out.push(l);
    }
    if (changed) fs.writeFileSync(file, out.join('\n'));
    return changed;
}

/** The unit test, and the migration with the corrections of the emails the app stores, in lib/pkp and in the app. */
function addPhp(app, root, to, log, lib) {
    const put = (f, text) => { fs.mkdirSync(path.dirname(path.join(to, f)), {recursive: true}); fs.writeFileSync(path.join(to, f), text); log.files.push(f); };
    const src = (f) => fs.readFileSync(path.join(__dirname, 'files', f), 'utf8');
    const emails = new Map(); // locale key: the keys of the emails that use it (two for emails.editorAssign.body on 3.5)
    for (const f of ['registry/emailTemplates.xml', ...git(root, 'ls-files', 'plugins/*emailTemplates.xml').split('\n').filter(Boolean)]) {
        for (const e of git(root, 'show', `HEAD:${f}`).matchAll(/<email\s([^>]*)>/g)) {
            const at = Object.fromEntries([...e[1].matchAll(/(\w+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
            for (const k of [at.subject, at.body]) if (k) emails.set(k, [...(emails.get(k) || []), at.key]);
        }
    }
    const php = (t) => `'${t.replace(/\\"/g, '"').replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
    const rows = {lib, app: new Set()};
    for (const d of log.done) for (const e of emails.get(d.key) || []) rows[d.area === 'lib/pkp' ? 'lib' : 'app'].add(`            [${[e, d.locale, d.from, d.to].map(php).join(', ')}],`);
    // an install upgraded to main stores 3.5's emails, some of which main keeps as task templates or no longer has wrong
    if (LINE === 'main') for (const k of ['lib', 'app']) for (const r of JSON.parse(fs.readFileSync(path.join(ROOT, `.reports/issues/placeholder-codes/stable-3_5_0/emails-${app}.json`), 'utf8'))[k]) rows[k].add(r);
    if (!to) return;
    log.emails = {lib: rows.lib.size, app: rows.app.size};
    fs.writeFileSync(path.join(OUT, `emails-${app}.json`), JSON.stringify({lib: [...rows.lib], app: [...rows.app]}, null, 1));
    const NAME = 'classes/migration/upgrade/v3_5_0/I00000_RepairEmailPlaceholders.php';
    put(`lib/pkp/${NAME}`, src('I00000_RepairEmailPlaceholders.php').replace('/*LIB*/', () => [...rows.lib].sort().join('\n')));
    put(NAME, src('app-I00000_RepairEmailPlaceholders.php').replace('/*APP*/', () => [...rows.app].sort().join('\n')));
    put('lib/pkp/tests/classes/i18n/LocalePlaceholdersTest.php', LINE === 'main' ? src('LocalePlaceholdersTest.php') : src('LocalePlaceholdersTest.php').replace(/^.*\/\/ main only$\n/gm, '').replace(/^ *\/\/ main only: from here[^]*?\/\/ main only: to here\n/gm, ''));
    // the 3.5 releases' block, after I13128_FixEmailUrlLinks; and main's upgrade to 3.6, before I12593_EmailToTaskTemplates
    // moves some of the stored emails into the task templates
    const xml = git(root, 'show', 'HEAD:dbscripts/xml/upgrade.xml');
    const line = '<migration class="APP\\migration\\upgrade\\v3_5_0\\I00000_RepairEmailPlaceholders"/>';
    const up = xml.replace(/^([ \t]*)<migration class="APP\\migration\\upgrade\\v3_5_0\\I13128_FixEmailUrlLinks"\/>.*$/m, (l, pad) => `${l}\n${pad}${line}`)
        .replace(/^([ \t]*)<migration class="PKP\\migration\\upgrade\\v3_6_0\\I12593_EmailToTaskTemplates"\/>.*$/m, (l, pad) => `${pad}${line}<!-- Before the emails become task templates -->\n${l}`);
    if (up === xml) throw new Error(`${app}: no I13128_FixEmailUrlLinks in upgrade.xml`);
    fs.mkdirSync(path.join(to, '../a/dbscripts/xml'), {recursive: true});
    fs.writeFileSync(path.join(to, '../a/dbscripts/xml/upgrade.xml'), xml);
    put('dbscripts/xml/upgrade.xml', up);
}

if (require.main === module) main();
module.exports = {malformed};

function main() {
    const summary = {line: LINE, apps: {}};
    const built = [], lib = new Set(); // lib/pkp's migration is one file, so it holds the emails of the three apps
    for (const app of APPS) {
        const root = path.join(CO, app);
        const work = fs.mkdtempSync(path.join(os.tmpdir(), 'correct-'));
        const log = {done: [], left: [], files: []};
        // the repositories a checkout of the app holds: itself, lib/pkp, and the plugins that are submodules
        const subs = git(root, 'submodule', 'status').split('\n').map((l) => l.trim().split(/\s+/)[1]).filter((p) => p && !/ui-library|COUNTER/.test(p));
        for (const repo of ['.', ...subs]) {
            const dirs = git(path.join(root, repo), 'ls-files', '*.po').split('\n').filter((f) => /(^|\/)locale\/[^/]+\/[^/]+\.po$/.test(f));
            for (const side of ['a', 'b']) {
                const to = path.join(work, side, repo);
                fs.mkdirSync(to, {recursive: true});
                if (dirs.length) execFileSync('bash', ['-c', 'git -C "$0" archive HEAD "${@:2}" | tar -x -C "$1"', path.join(root, repo), to, ...new Set(dirs.map((f) => f.replace(/(^|\/)locale\/.*/, '$1locale')))]);
            }
        }
        const roots = execFileSync('find', [path.join(work, 'b'), '-type', 'd', '-name', 'locale'], {encoding: 'utf8'}).split('\n').filter((d) => d && fs.existsSync(path.join(d, 'en')));
        for (const dir of roots.sort()) {
            const rel = path.relative(path.join(work, 'b'), dir);
            const area = rel === 'lib/pkp/locale' ? 'lib/pkp' : rel === 'locale' ? app : rel.replace(/\/locale$/, '');
            const english = {};
            for (const f of fs.readdirSync(path.join(dir, 'en')).filter((x) => x.endsWith('.po'))) for (const [k, v] of Object.entries(readPo(path.join(dir, 'en', f)))) english[k] = v.strs;
            // the English text's own wrong code is corrected with the translations that copied it
            const own = {};
            for (const [k, m] of Object.entries(ENGLISH)) if (english[k]) own[k] = english[k] = english[k].map((t) => t.replace(good, (c, n) => (m[n] ? `{$${m[n]}}` : c)));
            for (const loc of fs.readdirSync(dir).filter((l) => l !== 'en' || Object.keys(own).length).sort()) {
                for (const f of fs.readdirSync(path.join(dir, loc)).filter((x) => x.endsWith('.po')).sort()) {
                    const rowsOf = new Map(LIST.filter((r) => r.area === area && r.locale === loc && r.file === f && r.apps.includes(app) && (r.kind !== 'added' || r.alien.some((n) => typeof MAP['*'][n] === 'string'))).map((r) => [r.key, r]));
                    const l = {done: [], left: []};
                    if (rewrite(path.join(dir, loc, f), loc === 'en' ? own : english, rowsOf, loc, l)) log.files.push(path.join(rel, loc, f));
                    for (const k of ['done', 'left']) log[k].push(...l[k].map((x) => ({area, locale: loc, file: f, ...x, row: undefined, used: !!rowsOf.get(x.key)?.usedIn.includes(app) && rowsOf.get(x.key).lostIn.includes(app) && rowsOf.get(x.key).kind !== 'added', mail: rowsOf.get(x.key)?.mail})));
                }
            }
        }
        addPhp(app, root, null, log, lib);
        built.push({app, root, work, log});
    }
    fs.mkdirSync(OUT, {recursive: true});
    for (const {app, root, work, log} of built) {
        addPhp(app, root, path.join(work, 'b'), log, lib);
        let diff = '';
        for (const f of log.files) {
            try { execFileSync('diff', ['-uN', '--label', fs.existsSync(path.join(work, 'a', f)) ? `a/${f}` : '/dev/null', '--label', `b/${f}`, path.join(work, 'a', f), path.join(work, 'b', f)]); } catch (e) { if (e.status !== 1) throw e; diff += e.stdout.toString(); }
        }
        fs.writeFileSync(path.join(OUT, `fix-${app}.diff`), diff);
        fs.writeFileSync(path.join(OUT, `log-${app}.json`), JSON.stringify(log, null, 1));
        fs.rmSync(work, {recursive: true});
        const texts = (l) => new Set(l.map((r) => [r.area, r.locale, r.file, r.key].join(' '))).size;
        summary.apps[app] = {files: log.files.length, codes: log.done.length, texts: texts(log.done), inUse: texts(log.done.filter((r) => r.used)), left: texts(log.left), leftInUse: texts(log.left.filter((r) => r.used)), emails: log.emails};
    }
    console.log(JSON.stringify(summary, null, 1));
}
