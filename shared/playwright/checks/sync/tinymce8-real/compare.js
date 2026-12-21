// Compare the walk's recorded values (stored HTML, editor facts) before and after.
//   node compare.js <dir> [engine]
const fs = require('fs'), path = require('path');
const [dir, engine = 'chromium'] = process.argv.slice(2);
const APP = process.env.APP || 'ojs';
const sfx = process.argv[4] ? `-${process.argv[4]}` : "";
const B = JSON.parse(fs.readFileSync(path.join(dir, `walk-before-${engine}${sfx}-${APP}.json`)));
const A = JSON.parse(fs.readFileSync(path.join(dir, `walk-after-${engine}${sfx}-${APP}.json`)));
// KEYS=a,b,… names the values to compare (walk33.js records more than walk34.js).
const keys = process.env.KEYS ? process.env.KEYS.split(',') : ['stored', 'edited', 'loaded', 'aboutTyped', 'teamPasted', 'descPasted', 'aboutReloaded', 'titleEdited', 'absEdited', 'readerLinks'];
for (const step of Object.keys(B.steps)) {
    const b = B.steps[step], a = A.steps[step] || {};
    console.log(`\n## ${step}: before ${b.ok ? 'ok' : 'FAIL'}, after ${a.ok ? 'ok' : 'FAIL'}`);
    const ver = (s) => [...new Set((s.editors || s.editorsOpen || []).map((e) => e.version))].join(',');
    console.log(`versions: ${ver(b)} -> ${ver(a)}`);
    for (const k of keys) {
        if (b[k] === undefined && a[k] === undefined) continue;
        const sb = JSON.stringify(b[k]), sa = JSON.stringify(a[k]);
        console.log(sb === sa ? `= ${k}` : `≠ ${k}\n   before: ${sb}\n   after:  ${sa}`);
    }
    for (const k of ['editors', 'editorsOpen', 'editorsClosed']) {
        if (!b[k]) continue;
        const f = (l) => JSON.stringify((l || []).map((e) => ({id: e.id.replace(/-[0-9a-f]{12,}$/, ''), ro: e.readonly, dir: e.dir, h: e.height})));
        if (f(b[k]) !== f(a[k])) console.log(`≠ ${k}\n   before: ${f(b[k])}\n   after:  ${f(a[k])}`);
    }
    if ((a.errors || []).join() !== (b.errors || []).join()) console.log(`console before: ${JSON.stringify(b.errors)}\nconsole after: ${JSON.stringify(a.errors)}`);
}
