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

async function focus(page) {
	await page.evaluate(() => { ED.setContent(''); ED.focus(); ED.selection.select(ED.getBody(), true); ED.selection.collapse(true); });
}
async function read(page) {
	return page.evaluate(() => { if (CFG.save === 'save') { ED.save(); return document.getElementById('ed').value; } return ED.getContent(); });
}
async function paste(page, html, text) {
	await page.evaluate(([html, text]) => {
		const dt = new DataTransfer();
		if (html !== null) dt.setData('text/html', html);
		dt.setData('text/plain', text);
		const ev = new ClipboardEvent('paste', {clipboardData: dt, bubbles: true, cancelable: true});
		ED.getBody().dispatchEvent(ev);
	}, [html, text]);
	await page.waitForTimeout(400);
}
module.exports = {openEditor, focus, read, paste};
