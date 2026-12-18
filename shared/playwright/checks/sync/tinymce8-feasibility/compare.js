// compare.js <out.json> old new [old new ...]: per pair, how the stored HTML differs
const fs = require('fs');
const [file, ...rest] = process.argv.slice(2);
const all = JSON.parse(fs.readFileSync(file));
const items = require(__dirname + '/corpus-crafted.js').map(([id, html]) => ['c:' + id, html]).concat(
	JSON.parse(fs.readFileSync((process.env.TMCE_WORK || '/tmp/tmce8') + '/corpus-db.json')).map((r, i) => ['db' + i + ':' + r.src, r.html]));
const raw = Object.fromEntries(items);
const ws = s => (s || '').replace(/\s+/g, ' ').replace(/> </g, '><').trim();
const verbose = process.env.V;
for (let i = 0; i < rest.length; i += 2) {
	const A = all[rest[i]], B = all[rest[i + 1]];
	const ia = Object.fromEntries(A.results.map(r => [r.id, r])), ib = Object.fromEntries(B.results.map(r => [r.id, r]));
	let n = 0, same = 0, wsOnly = 0, domSame = 0, diff = [], oldUnstable = 0, newUnstable = 0;
	for (const id in ia) {
		const a = ia[id], b = ib[id]; n++;
		if (a.err || b.err) { diff.push([id, 'ERR', a.err || a.o1, b.err || b.o1]); continue; }
		if (a.o1 !== a.o2) oldUnstable++;
		if (b.o1 !== b.o2) newUnstable++;
		if (a.o1 === b.o1) same++; else if (ws(a.o1) === ws(b.o1)) wsOnly++; else if (a.o1c === b.o1c || ws(a.o1c) === ws(b.o1c)) domSame++; else diff.push([id, '', a.o1, b.o1]);
	}
	console.log(`\n### ${rest[i]} (${A.version}) vs ${rest[i + 1]} (${B.version}): ${n} items, identical ${same}, whitespace-only ${wsOnly}, same DOM ${domSame}, different ${diff.length}; not idempotent: old ${oldUnstable}, new ${newUnstable}`);
	for (const [id, tag, a, b] of diff.slice(0, verbose ? 1000 : 60)) {
		let p = 0; while (p < a.length && a[p] === b[p]) p++; let q = 0; while (q < a.length - p && q < b.length - p && a[a.length-1-q] === b[b.length-1-q]) q++;
		const cut = (s) => p > 60 ? '…' + s.slice(p - 50, s.length - q + 40) : s.slice(0, s.length - q + 40);
		console.log(`- ${id} ${tag}\n    in : ${JSON.stringify(raw[id].length > 220 ? cut(raw[id]) : raw[id]).slice(0, 260)}\n    old: ${JSON.stringify(cut(a)).slice(0, 260)}\n    new: ${JSON.stringify(cut(b)).slice(0, 260)}`);
	}
}
