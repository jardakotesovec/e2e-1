const REPO = require('path').resolve(__dirname, '../../../../..');
const PKGS = process.env.TMCE_PKGS || '/tmp/tmce8/pkgs';
// Output harness: every corpus item through each editor configuration.
// node run.js <out.json> [config...]   (browser via the pkp-e2e Playwright install)
const path = require('path'), fs = require('fs');
const { chromium, firefox, webkit } = require(REPO + '/node_modules/playwright');
const H = __dirname;
const ROOTS = {
	'4.9.11': REPO + '/checkouts/stable-3_3_0/ojs/lib/pkp/lib/vendor/tinymce/tinymce',
	'5.10.9': PKGS + '/t5.10.9/package', '7.9.3': PKGS + '/t7.9.3/package',
	'8.12.0': PKGS + '/t8.12.0/package'};
const JQ = REPO + '/checkouts/stable-3_3_0/ojs/lib/pkp/lib/vendor/components/jquery/jquery.min.js';
const PAGE = 'http://localhost/index.php/publicknowledge/management/settings/context';
const TYPES = {js: 'application/javascript', css: 'text/css', html: 'text/html', woff: 'font/woff', json: 'application/json'};

function corpus() {
	const crafted = require(path.join(H, 'corpus-crafted.js')).map(([id, html]) => ({id: 'c:' + id, html}));
	const db = JSON.parse(fs.readFileSync(path.join(process.env.TMCE_WORK || '/tmp/tmce8', 'corpus-db.json'))).map((r, i) => ({id: 'db' + i + ':' + r.src, html: r.html}));
	return crafted.concat(db);
}
async function openEditor(browser, name) {
	const page = await browser.newPage();
	const errors = [];
	page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text().slice(0, 300)); });
	page.on('pageerror', e => errors.push('pageerror: ' + e.message));
	await page.route('http://localhost/**', async route => {
		const u = new URL(route.request().url());
		let file = null, body = null;
		if (u.pathname === new URL(PAGE).pathname) {
			body = `<!DOCTYPE html><html><head><meta charset="utf-8"><script src="/jq.js"></script><script src="/configs.js"></script><script>window.__wf=1</script></head><body><div id="host"></div></body></html>`;
			return route.fulfill({status: 200, contentType: 'text/html', body});
		}
		if (u.pathname === '/jq.js') file = JQ;
		else if (u.pathname === '/configs.js') file = path.join(H, 'configs.js');
		else if (u.pathname === '/wordfilter.js') file = path.join(process.env.TMCE_WORK || '/tmp/tmce8', 'wordfilter.js');
		else { const m = u.pathname.match(/^\/t\/([^/]+)\/(.*)$/); if (m && ROOTS[m[1]]) file = path.join(ROOTS[m[1]], m[2]); }
		if (!file || !fs.existsSync(file)) return route.fulfill({status: 404, body: 'nf'});
		route.fulfill({status: 200, contentType: TYPES[file.split('.').pop()] || 'application/octet-stream', body: fs.readFileSync(file)});
	});
	await page.goto(PAGE);
	const ok = await page.evaluate(async (name) => {
		const c = window.HARNESS_CONFIGS[name];
		await new Promise((res, rej) => {
			const s = document.createElement('script'); s.src = '/t/' + c.ver + '/tinymce.min.js'; s.onload = () => { const w = document.createElement('script'); w.src = '/wordfilter.js'; w.onload = res; document.head.appendChild(w); }; s.onerror = rej; document.head.appendChild(s);
		});
		const host = document.getElementById('host');
		host.innerHTML = c.mode === 'iframe' ? '<textarea id="ed"></textarea>' : '<div id="ed"></div>';
		const init = c.init();
		init.selector = '#ed';
		return await new Promise((res) => {
			const prev = init.init_instance_callback;
			init.init_instance_callback = (ed) => { window.ED = ed; window.CFG = c; res(tinymce.majorVersion + '.' + tinymce.minorVersion); };
			tinymce.init(init);
			setTimeout(() => res('TIMEOUT'), 15000);
		});
	}, name);
	return {page, errors, ok};
}
async function runItems(page, items) {
	return page.evaluate((items) => {
		const ed = window.ED, c = window.CFG;
		const out = (html) => {
			ed.setContent(html);
			if (c.save === 'save') { ed.save(); return document.getElementById('ed').value; }
			return ed.getContent();
		};
		return items.map(it => {
			try { const o1 = out(it.html); const o2 = out(o1); const t = document.createElement('template'); t.innerHTML = o1; return {id: it.id, o1, o2, o1c: t.innerHTML}; }
			catch (e) { return {id: it.id, err: String(e && e.message || e)}; }
		});
	}, items);
}
(async () => {
	const [outFile, ...names] = process.argv.slice(2);
	const engine = process.env.ENGINE || 'chromium';
	const browser = await ({chromium, firefox, webkit})[engine].launch();
	const items = process.env.CORPUS ? JSON.parse(fs.readFileSync(process.env.CORPUS)) : corpus();
	const all = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile)) : {};
	for (const name of names) {
		const {page, errors, ok} = await openEditor(browser, name);
		const res = ok === 'TIMEOUT' ? [] : await runItems(page, items);
		all[name] = {engine, version: ok, errors: [...new Set(errors)], results: res};
		console.log(name, ok, 'items', res.length, 'errors', all[name].errors.length);
		await page.close();
	}
	fs.writeFileSync(outFile, JSON.stringify(all));
	await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
