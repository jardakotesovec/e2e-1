const REPO = require('path').resolve(__dirname, '../../../../..');
const PKGS = process.env.TMCE_PKGS || '/tmp/tmce8/pkgs';
const { chromium } = require(REPO + '/node_modules/playwright');
const fs = require('fs');
const ROOT = {'7.9.3': PKGS + '/t7.9.3/package', '8.12.0': PKGS + '/t8.12.0/package'};
(async () => {
	const b = await chromium.launch();
	for (const ver of ['7.9.3', '8.12.0']) {
		const p = await b.newPage(); const logs = [];
		p.on('console', m => logs.push(m.type() + ': ' + m.text().slice(0, 160)));
		await p.route('http://localhost/**', r => { const u = new URL(r.request().url());
			if (u.pathname === '/') return r.fulfill({contentType: 'text/html', body: '<!DOCTYPE html><textarea id="a" readonly rows="3" dir="rtl"></textarea><textarea id="b" rows="12"></textarea><textarea id="c"></textarea>'});
			const f = ROOT[ver] + u.pathname.replace(/^\/t/, ''); if (!fs.existsSync(f)) return r.fulfill({status: 404, body: ''});
			r.fulfill({contentType: f.endsWith('.css') ? 'text/css' : 'application/javascript', body: fs.readFileSync(f)}); });
		await p.goto('http://localhost/');
		await p.addScriptTag({url: '/t/tinymce.min.js'});
		const res = await p.evaluate(async () => {
			// 3.5's pattern: SiteHandler.triggerTinyMCESetup writes into the shared params; Handler.js passes that object to createEditor for each field
			const P = {license_key: 'gpl', plugins: ['link'], statusbar: false, menubar: false};
			P.setup = (ed) => { const t = document.getElementById(ed.id);
				if (t.getAttribute('readonly')) P.readonly = true;
				if (t.getAttribute('dir')) P.directionality = t.getAttribute('dir');
				P.height = ((t.getAttribute('rows') || 10) * 20) + 'px'; };
			const out = {};
			for (const id of ['a', 'b', 'c']) {
				const ed = tinymce.EditorManager.createEditor(id, P); ed.render();
				await new Promise(r => ed.on('init', r));
				out[id] = {readonly: ed.mode.isReadOnly(), dir: ed.getBody().dir || ed.options.get('directionality'), height: ed.getContainer().style.height};
			}
			const n = document.createElement('textarea'); n.id = 'nolicense'; document.body.appendChild(n);
			const ed2 = tinymce.EditorManager.createEditor('nolicense', {plugins: ['link']}); ed2.render();
			await new Promise(r => { ed2.on('init', r); setTimeout(r, 3000); });
			out.nolicense = {readonly: ed2.mode && ed2.mode.isReadOnly(), disabled: ed2.options && ed2.options.get('disabled'), initialized: ed2.initialized};
			return out;
		});
		console.log(ver, JSON.stringify(res)); console.log('  ', logs.filter(l => /licen|warn|error/i.test(l)).slice(0, 3).join(' || '));
		await p.close();
	}
	await b.close();
})();
