// Side-by-side images of the walk's screenshots: before (left) and after (right), one PNG per shot.
//   node shared/playwright/checks/sync/tinymce8-real/pair.js <shots dir> <out dir> [engine] [beforeLabel] [afterLabel]
const fs = require('fs');
const path = require('path');
const {chromium} = require('playwright');

(async () => {
    const [dir, out, engine = 'chromium', bl = 'before', al = 'after'] = process.argv.slice(2);
    fs.mkdirSync(out, {recursive: true});
    const re = new RegExp(`^before-${engine}-(.+)\\.png$`);
    const names = fs.readdirSync(dir).map((f) => (re.exec(f) || [])[1]).filter(Boolean).sort();
    const browser = await chromium.launch();
    const page = await browser.newPage({viewport: {width: 1400, height: 400}});
    const made = [];
    for (const n of names) {
        const b = path.join(dir, `before-${engine}-${n}.png`);
        const a = path.join(dir, `after-${engine}-${n}.png`);
        const img = (f) => fs.existsSync(f) ? `<img src="data:image/png;base64,${fs.readFileSync(f).toString('base64')}">` : '<div class="missing">no screenshot</div>';
        await page.setContent(`<!doctype html><html><head><style>
            body{margin:0;font:14px/1.3 system-ui,sans-serif;background:#fff}
            h1{font-size:15px;margin:8px 12px}
            .row{display:flex;gap:12px;padding:0 12px 12px;align-items:flex-start}
            .col{flex:1;min-width:0} .col h2{font-size:13px;margin:4px 0;color:#444}
            img{max-width:100%;border:1px solid #bbb} .missing{padding:40px;border:1px dashed #c00;color:#c00}
            </style></head><body><h1>${n}</h1><div class="row">
            <div class="col"><h2>${bl}</h2>${img(b)}</div><div class="col"><h2>${al}</h2>${img(a)}</div></div></body></html>`);
        const file = path.join(out, `${engine}-${n}.png`);
        await page.screenshot({path: file, fullPage: true});
        made.push(file);
    }
    await browser.close();
    console.log(made.join('\n'));
})();
