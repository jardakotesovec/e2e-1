const REPO = require('path').resolve(__dirname, '../../../../..');
const PKGS = process.env.TMCE_PKGS || '/tmp/tmce8/pkgs';
// Typing and pasting, per configuration: what the field stores after a user action.
const fs = require('fs'), path = require('path');
const { chromium } = require(REPO + '/node_modules/playwright');
const R = require('./run-lib.js');
const WORD = fs.readFileSync(path.join(__dirname, 'paste-word.html'), 'utf8');
const GDOCS = '<meta charset="utf-8"><b style="font-weight:normal;" id="docs-internal-guid-1a2b3c"><p dir="ltr" style="line-height:1.38;margin-top:0pt;margin-bottom:0pt;"><span style="font-size:11pt;font-family:Arial,sans-serif;color:#000000;background-color:transparent;font-weight:700;font-style:normal;font-variant:normal;text-decoration:none;vertical-align:baseline;white-space:pre;white-space:pre-wrap;">Bold heading</span></p><br /><p dir="ltr" style="line-height:1.38;margin-top:0pt;margin-bottom:0pt;"><span style="font-size:11pt;font-family:Arial,sans-serif;color:#000000;font-weight:400;font-style:italic;vertical-align:baseline;white-space:pre-wrap;">Italic body with </span><a href="https://example.org/" style="text-decoration:none;"><span style="font-size:11pt;color:#1155cc;text-decoration:underline;">a link</span></a><span style="font-size:11pt;vertical-align:super;">2</span></p><ul style="margin-top:0;margin-bottom:0;"><li dir="ltr" style="list-style-type:disc;font-size:11pt;"><p dir="ltr" role="presentation" style="line-height:1.38;margin-top:0pt;margin-bottom:0pt;"><span style="font-size:11pt;">item</span></p></li></ul></b>';
const WEB = '<div class="article-body" style="font-family: Georgia; color: rgb(34, 34, 34);"><h2 class="title" id="x">Web heading</h2><p class="lead" style="margin: 0 0 1em;">Para with <span class="highlight" style="background: yellow;">span</span> and <a href="/relative/link" target="_blank" class="ext">rel link</a>.</p><img src="https://example.org/i.png" width="10" data-src="lazy.png" srcset="a.png 1x"><table class="data"><tr><td style="border:1px solid">cell</td></tr></table></div>';
const ACTIONS = [
	['type', async (p, ed) => { await p.keyboard.type('Hello world'); }],
	['enter', async (p) => { await p.keyboard.type('a'); await p.keyboard.press('Enter'); await p.keyboard.type('b'); }],
	['enter-twice', async (p) => { await p.keyboard.type('a'); await p.keyboard.press('Enter'); await p.keyboard.press('Enter'); await p.keyboard.type('b'); }],
	['shift-enter', async (p) => { await p.keyboard.type('a'); await p.keyboard.press('Shift+Enter'); await p.keyboard.type('b'); }],
	['ctrl-b', async (p) => { await p.keyboard.type('x '); await p.keyboard.press('Control+b'); await p.keyboard.type('bold'); await p.keyboard.press('Control+b'); await p.keyboard.type(' plain'); }],
	['ctrl-i', async (p) => { await p.keyboard.press('Control+i'); await p.keyboard.type('it'); await p.keyboard.press('Control+i'); await p.keyboard.type(' r'); }],
	['sup-cmd', async (p) => { await p.keyboard.type('E=mc'); await p.evaluate(() => ED.execCommand('Superscript')); await p.keyboard.type('2'); }],
	['link-cmd', async (p) => { await p.keyboard.type('word'); await p.keyboard.press('Shift+Home'); await p.evaluate(() => ED.execCommand('mceInsertLink', false, 'https://example.org/x')); }],
	['link-rel', async (p) => { await p.keyboard.type('word'); await p.keyboard.press('Shift+Home'); await p.evaluate(() => ED.execCommand('mceInsertLink', false, 'about/submissions')); }],
	['link-var', async (p) => { await p.keyboard.type('word'); await p.keyboard.press('Shift+Home'); await p.evaluate(() => ED.execCommand('mceInsertLink', false, '{$submissionUrl}')); }],
	['list-cmd', async (p) => { await p.keyboard.type('one'); await p.evaluate(() => ED.execCommand('InsertUnorderedList')); await p.keyboard.press('Enter'); await p.keyboard.type('two'); }],
	['nbsp-spaces', async (p) => { await p.keyboard.type('a  b   c '); }],
	['type-delete-all', async (p) => { await p.keyboard.type('gone'); await p.keyboard.press('Control+a'); await p.keyboard.press('Backspace'); }],
	['insert-var', async (p) => { await p.keyboard.type('Dear '); await p.evaluate(() => ED.insertContent('<span class="pkpTag mceNonEditable" data-symbolic="recipientName">Recipient Name</span>')); await p.keyboard.type(', hi'); }],
	['insert-var-text', async (p) => { await p.keyboard.type('Dear '); await p.evaluate(() => ED.insertContent('{$recipientName}')); await p.keyboard.type(', hi'); }],
	['paste-word', async (p) => { await R.paste(p, WORD, 'Word text'); }],
	['paste-gdocs', async (p) => { await R.paste(p, GDOCS, 'Bold heading'); }],
	['paste-web', async (p) => { await R.paste(p, WEB, 'Web heading'); }],
	['paste-plain', async (p) => { await R.paste(p, null, 'line one\nline two\n\npara two\ttab <b>not html</b> & amp'); }],
	['paste-plain-url', async (p) => { await R.paste(p, null, 'https://example.org/a?b=1'); }],
	['paste-into-text', async (p) => { await p.keyboard.type('before '); await R.paste(p, '<p>pasted <strong>para</strong></p><p>second</p>', 'pasted para\nsecond'); await p.keyboard.type(' after'); }],
];
(async () => {
	const [outFile, ...names] = process.argv.slice(2);
	const browser = await chromium.launch();
	const all = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile)) : {};
	for (const name of names) {
		const res = {};
		for (const [aid, fn] of ACTIONS) {
			const {page, ok, errors} = await R.openEditor(browser, name);
			try {
				await R.focus(page);
				await fn(page);
				await page.waitForTimeout(150);
				res[aid] = await R.read(page);
			} catch (e) { res[aid] = 'ERR ' + e.message.slice(0, 200); }
			if (errors.length) res[aid + ':console'] = [...new Set(errors)].join(' | ').slice(0, 400);
			await page.close();
		}
		all[name] = res; console.log(name, 'done');
	}
	fs.writeFileSync(outFile, JSON.stringify(all, null, 1));
	await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
