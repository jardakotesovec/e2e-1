// Helpers for walk.js (docs/issues/U30-A14-author-response-pasted-picture-broken.md). Runs nothing
// when required. The PNG builder, the box and picture reads and the traffic capture follow the U30
// claim check shared/playwright/checks/U30/I07G/i07g.js, copied here so this folder stands alone.
const zlib = require('zlib');
const {idle} = require('../../../probe');

const T = 30_000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (s, n = 300) => (s == null ? s : String(s).replace(/\s+/g, ' ').trim().slice(0, n));
const shortUrl = (u) => (u == null ? u : String(u).replace(/^https?:\/\/[^/]+/, ''));
const shortSrc = (s) => (s == null ? s : /^data:/.test(s) ? `${s.slice(0, 30)}… (${s.length} chars)` : shortUrl(s));

/** A w×h PNG of one colour, as base64. */
function png(w, h, [r, g, b]) {
    const chunk = (type, data) => {
        const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
        const td = Buffer.concat([Buffer.from(type), data]);
        const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(td));
        return Buffer.concat([len, td, crc]);
    };
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
    const raw = Buffer.alloc((w * 3 + 1) * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = y * (w * 3 + 1) + 1 + x * 3; raw[o] = r; raw[o + 1] = g; raw[o + 2] = b; }
    return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]).toString('base64');
}

/** Every request the page sends while `fn` runs, static assets left out: method, address, status, answer type and head. */
async function traffic(page, fn) {
    const seen = [];
    const onReq = (r) => {
        const u = r.url();
        if (r.method() === 'GET' && !/\/index\.php\/|\/api\//.test(u)) return;
        seen.push({req: r, method: r.method(), url: shortUrl(u), sentType: r.headers()['content-type'] || null});
    };
    page.on('request', onReq);
    try { await fn(); } finally { page.off('request', onReq); }
    const out = [];
    for (const s of seen) {
        const res = await s.req.response().catch(() => null);
        let head = null;
        if (res) { try { head = flat(await res.text(), 160); } catch (e) { head = null; } }
        out.push({method: s.method, url: s.url, sentType: s.sentType && s.sentType.replace(/; boundary=.*/, '; boundary=…'),
            status: res ? res.status() : 'no response', answerType: res ? res.headers()['content-type'] || null : null, answerHead: head});
    }
    return out;
}

/** Console errors and uncaught page errors while `fn` runs. */
async function scriptErrors(page, fn) {
    const errs = [];
    const onC = (m) => { if (m.type() === 'error') errs.push(`console: ${flat(m.text(), 200)}`); };
    const onE = (e) => errs.push(`uncaught: ${flat(e.message, 200)}`);
    page.on('console', onC); page.on('pageerror', onE);
    let value;
    try { value = await fn(); } finally { page.off('console', onC); page.off('pageerror', onE); }
    return {value, errors: errs};
}

/** The rich text box (TinyMCE) of a window: its iframe and editor id; the English one when there are several. */
async function box(scope) {
    const frames = scope.locator('iframe');
    await frames.first().waitFor({timeout: T});
    let ifr = frames.first();
    for (const f of await frames.all()) {
        const id = (await f.getAttribute('id')) || '';
        if (/-en(_|$)|-en-/.test(id)) { ifr = f; break; }
    }
    const id = ((await ifr.getAttribute('id')) || '').replace(/_ifr$/, '');
    return {ifr, id, count: await frames.count()};
}

/** What the box shows (each picture's address and whether it is drawn) and the text the form would post. */
async function boxPictures(page, b) {
    const frame = await (await b.ifr.elementHandle()).contentFrame();
    await sleep(800);
    const shown = await frame.evaluate(() => [...document.body.querySelectorAll('img')].map((i) => ({src: i.getAttribute('src'), drawn: i.complete && i.naturalWidth > 0})));
    const content = await page.evaluate((id) => {
        const ed = window.tinymce && window.tinymce.get(id);
        return ed ? ed.getContent() : null;
    }, b.id);
    return {
        shown: shown.map((s) => ({...s, src: shortSrc(s.src)})),
        inText: content == null ? null : [...content.matchAll(/<img[^>]*src="([^"]*)"/g)].map((m) => shortSrc(m[1])),
        text: content == null ? null : flat(content.replace(/src="data:[^"]*"/g, 'src="data:…"'), 300),
    };
}

/** The pictures a read-only window shows: address, drawn or not, width. */
async function shownPictures(scope) {
    await sleep(1500);
    return (await scope.locator('img').evaluateAll((els) => els.map((i) => ({src: i.getAttribute('src'), drawn: i.complete && i.naturalWidth > 0, width: i.naturalWidth}))))
        .map((p) => ({...p, src: shortSrc(p.src)}));
}

/**
 * A person's paste: the picture is put on the browser's clipboard, the caret goes to the end of the
 * box's text, and Ctrl+V is pressed. Falls back to the browser's paste event carrying the file when
 * the clipboard cannot be written (recorded as `how`).
 */
async function pastePicture(page, b, b64) {
    const origin = new URL(page.url()).origin;
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], {origin}).catch(() => {});
    const wrote = await page.evaluate(async (b64) => {
        try {
            const bin = atob(b64); const bytes = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
            await navigator.clipboard.write([new ClipboardItem({'image/png': new Blob([bytes], {type: 'image/png'})})]);
            return null;
        } catch (e) { return String(e && e.message || e); }
    }, b64);
    const frame = await (await b.ifr.elementHandle()).contentFrame();
    await frame.locator('body').click();
    await page.keyboard.press('Control+End');
    let how = 'clipboard, Ctrl+V';
    if (wrote === null) {
        await page.keyboard.press('Control+V');
    } else {
        how = `paste event (clipboard refused: ${flat(wrote, 120)})`;
        await frame.evaluate((b64) => {
            const bin = atob(b64); const bytes = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
            const dt = new DataTransfer();
            dt.items.add(new File([bytes], 'figure.png', {type: 'image/png'}));
            document.body.dispatchEvent(new ClipboardEvent('paste', {bubbles: true, cancelable: true, clipboardData: dt}));
        }, b64);
    }
    await sleep(2500);
    await idle(page);
    return how;
}

async function editorNotices(page) {
    return (await page.locator('.tox-notification:visible').allInnerTexts().catch(() => [])).map((t) => flat(t, 200));
}

const visibleDialogs = (page) => page.locator('[role="dialog"]:visible');

module.exports = {T, sleep, flat, shortUrl, shortSrc, png, traffic, scriptErrors, box, boxPictures, shownPictures, pastePicture, editorNotices, visibleDialogs};
