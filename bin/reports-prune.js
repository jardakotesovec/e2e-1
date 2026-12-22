#!/usr/bin/env node
/**
 * @file bin/reports-prune.js
 *
 * Keeps `.reports/` (session scratch, gitignored; RUNBOOK step 10) from
 * filling the disk. Files older than the retention (7 days by
 * default) lose their bulk: screenshots, videos, traces, zips, SQL
 * snapshots, GeoIP databases, request logs (`.jsonl`), Playwright output
 * dirs (`pw-out*`), logs over 1 MB and any other file over 5 MB. The notes
 * stay: `.md` files (the `diagnosis.md` files code comments cite, the
 * phase status), `fleet.json` and other small text, so a cited path still
 * opens. The age is each file's own, so long-lived dirs (`sync/`,
 * `cypress/`, `issues/`) lose only their old bulk.
 *
 * Never touched: `locks/` (bin/app-lock.sh), `servers*` (probe-server pid
 * files), `lib-triage/` and `ci-tally/` (caches), `datasets/` (the
 * upgrade logs the dataset fleets name), and any folder directly under
 * `.reports/` that holds a file named `.keep`.
 *
 * bin/slot.js runs it on a slot's clone at every release (a pause or an
 * end; harness.md "Slots"), and at every session start on a machine
 * without slots, so it needs no one to remember it. A finished feature's
 * session runs it on the feature's own folder, whatever the files' age
 * (RUNBOOK step 11).
 *
 *   npm run reports-prune                       # dry run: what would go, per entry
 *   npm run reports-prune -- --apply [--days 7] [--dir <clone>]
 *   npm run reports-prune -- --apply --feature U40    # .reports/U40 alone, at any age
 */
const fs = require('fs');
const path = require('path');

const DEFAULT_DAYS = 7;
const KEEP_TOP = [/^locks$/, /^servers/, /^lib-triage$/, /^ci-tally$/, /^datasets$/];
const HEAVY_EXT = new Set(['.png', '.jpg', '.jpeg', '.webm', '.mp4', '.trace', '.zip', '.gz', '.mmdb', '.sql', '.jsonl', '.har']);
const BIG_LOG = 1024 * 1024;
const BIG_FILE = 5 * 1024 * 1024;

function isBulk(file, size, inPwOut) {
    const base = path.basename(file);
    const ext = path.extname(base).toLowerCase();
    if (ext === '.md' || base === 'fleet.json') return false;
    if (inPwOut || HEAVY_EXT.has(ext)) return true;
    if (ext === '.log') return size > BIG_LOG;
    return size > BIG_FILE;
}

/**
 * Prune <dir>/.reports, or only its folder `feature`, at any age. Returns {files, bytes, entries: {<top entry>: {files, bytes}}};
 * nothing is removed unless apply. Never throws for a file it cannot read or remove.
 */
function pruneReports(dir, {days = DEFAULT_DAYS, apply = false, feature = null} = {}) {
    const root = path.join(dir, '.reports');
    const cutoff = feature ? Infinity : Date.now() - days * 86400 * 1000;
    const out = {files: 0, bytes: 0, entries: {}};
    let top;
    try {
        top = fs.readdirSync(root);
    } catch {
        return out;
    }
    const walk = (p, entry, inPwOut) => {
        let st;
        try {
            st = fs.lstatSync(p);
        } catch {
            return;
        }
        if (st.isDirectory()) {
            const pw = inPwOut || path.basename(p).startsWith('pw-out');
            let kids = [];
            try {
                kids = fs.readdirSync(p);
            } catch {
                return;
            }
            for (const k of kids) walk(path.join(p, k), entry, pw);
            if (apply && p !== root) {
                try {
                    if (!fs.readdirSync(p).length) fs.rmdirSync(p);
                } catch {}
            }
            return;
        }
        if (!st.isFile() || st.mtimeMs >= cutoff || !isBulk(p, st.size, inPwOut)) return;
        if (apply) {
            try {
                fs.unlinkSync(p);
            } catch {
                return;
            }
        }
        const e = (out.entries[entry] ||= {files: 0, bytes: 0});
        e.files++;
        e.bytes += st.size;
        out.files++;
        out.bytes += st.size;
    };
    for (const t of top) {
        if (feature && t !== feature) continue;
        if (KEEP_TOP.some((re) => re.test(t)) || fs.existsSync(path.join(root, t, '.keep'))) continue;
        walk(path.join(root, t), t, false);
    }
    return out;
}

const gb = (b) => `${(b / 1024 ** 3).toFixed(2)} GB`;

function main() {
    const args = process.argv.slice(2);
    const opt = (name) => {
        const i = args.indexOf(name);
        return i >= 0 ? args[i + 1] : undefined;
    };
    const days = Number(opt('--days') ?? DEFAULT_DAYS);
    if (!Number.isFinite(days) || days < 1) {
        console.error('reports-prune: --days takes a whole number of days, 1 or more');
        process.exit(1);
    }
    const feature = opt('--feature') ?? null;
    if (args.includes('--feature') && !/^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(feature || '')) {
        console.error('reports-prune: --feature takes the name of a folder under .reports/, e.g. U40');
        process.exit(1);
    }
    const dir = path.resolve(opt('--dir') ?? path.join(__dirname, '..'));
    const apply = args.includes('--apply');
    const res = pruneReports(dir, {days, apply, feature});
    const rows = Object.entries(res.entries).sort((a, b) => b[1].bytes - a[1].bytes);
    for (const [name, e] of rows.slice(0, 25)) console.log(`${gb(e.bytes).padStart(9)} ${String(e.files).padStart(6)} files  ${name}`);
    if (rows.length > 25) console.log(`   … ${rows.length - 25} more entries`);
    console.log(`reports-prune: ${apply ? 'removed' : 'would remove'} ${res.files} files, ${gb(res.bytes)}, ${feature ? 'of any age' : `older than ${days} days`} from ${path.join(dir, '.reports', feature || '')}${apply ? '' : ' (dry run; --apply to remove)'}`);
}

module.exports = {pruneReports, DEFAULT_DAYS};

if (require.main === module) main();
