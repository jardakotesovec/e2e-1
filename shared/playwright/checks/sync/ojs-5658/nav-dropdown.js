/**
 * @file shared/playwright/checks/sync/ojs-5658/nav-dropdown.js
 *
 * pkp-lib#13008 / pkp/ojs#5658 (stable-3_3_0): the default theme's
 * dropdown in the first primary-nav item. Serves the fleet's compiled
 * stylesheet as it is ("orig") and with the PR's change applied to the
 * compiled CSS ("patched"; on 3.5 and main the same `> a` / `> button`
 * narrowing ported, the hover rule left as it is there), moves the
 * dropdown item first or leaves it last, opens it by hover and by
 * keyboard (and on 3.3 an "alt" variant, the PR with a hover offset
 * matching the keyboard-opened position), and measures the submenu links against the submenu box and
 * the toggle. Desktop 1280 wide and phone 390 wide.
 *
 *   PROBE_FEATURE=pr5658-3_3 PROBE_AGENT=nav node bin/probe.js ojs shared/playwright/checks/sync/ojs-5658/nav-dropdown.js
 *   (pr5658-3_5, pr5658: the 3.5 and main dataset fleets)
 */
const {forEachApp, launch, shot, record, idle} = require('../../../probe');

const P = '.pkp_navigation_primary';
function patch(css, line) {
    const out = css
        .split(`${P}>li:first-child a,${P}>li:first-child button{`).join(`${P}>li:first-child>a,${P}>li:first-child>button{`)
        .split(`${P}>li:last-child a,${P}>li:last-child button{`).join(`${P}>li:last-child>a,${P}>li:last-child>button{`)
        .split(`${P}>li:first-child a{`).join(`${P}>li:first-child>a{`)
        .split(`${P}>li:last-child a{`).join(`${P}>li:last-child>a{`);
    // 3.3 only: the PR also drops the `left: 1rem` hover rule
    const final = line === 'stable-3_3_0' ? out.split(`${P}>li:hover ul{left:1rem}`).join('') : out;
    if (final === css) throw new Error('patch matched nothing');
    return final;
}
// 3.3 alternative: keep a hover offset, but one that matches where Bootstrap's
// Popper puts the keyboard-opened menu (the toggle's box: +0.5em, the first item -0.5em)
function alt(css) {
    const out = patch(css, 'stable-3_3_0') + `${P}>li:hover ul{left:0.5em}${P}>li:first-child:hover ul{left:-0.5em}`;
    return out;
}

async function measure(page) {
    return page.evaluate(() => {
        const r = (e) => { const b = e.getBoundingClientRect(); return {l: +b.left.toFixed(1), r: +b.right.toFixed(1), t: +b.top.toFixed(1), b: +b.bottom.toFixed(1)}; };
        const nav = document.querySelector('#navigationPrimary');
        const items = [...nav.children];
        const li = items.find((x) => x.querySelector('ul'));
        const toggle = li.querySelector(':scope > a, :scope > button');
        const ul = li.querySelector('ul');
        const u = r(ul);
        const links = [...ul.querySelectorAll('a')].map((a) => ({text: a.textContent.trim(), ...r(a), ml: getComputedStyle(a).marginLeft, mr: getComputedStyle(a).marginRight}));
        return {
            position: `${items.indexOf(li) + 1}/${items.length}`,
            toggle: r(toggle), toggleTag: toggle.tagName, ul: u, ulClass: ul.className,
            visible: u.l > -1000 && getComputedStyle(ul).display !== 'none',
            ulLeftMinusToggleLeft: +(u.l - r(toggle).l).toFixed(1),
            ulRightMinusToggleRight: +(u.r - r(toggle).r).toFixed(1),
            linksOverflowLeft: Math.max(...links.map((x) => +(u.l - x.l).toFixed(1))),
            linksOverflowRight: Math.max(...links.map((x) => +(x.r - u.r).toFixed(1))),
            links,
        };
    });
}

// NAV_VARIANTS=served measures the stylesheet the fleet compiles, untouched:
// the checkout's own head.less (the fix applied there, or the tip after a revert)
function variants(app) {
    if (process.env.NAV_VARIANTS) return process.env.NAV_VARIANTS.split(',');
    return app.line === 'stable-3_3_0' ? ['orig', 'patched', 'alt'] : ['orig', 'patched'];
}

forEachApp(async (app) => {
    const out = {};
    for (const width of [1280, 390]) {
        for (const variant of variants(app)) {
            for (const where of ['first', 'last']) {
                for (const mode of width === 1280 ? ['hover', 'keyboard', 'hover-rtl', 'keyboard-rtl'] : ['tap']) {
                    const {page, close} = await launch(app, {record: false});
                    try {
                        await page.setViewportSize({width, height: 900});
                        await page.route(/css\?name=stylesheet/, async (route) => {
                            const res = await route.fetch();
                            const body = await res.text();
                            await route.fulfill({response: res, body: variant === 'patched' ? patch(body, app.line) : variant === 'alt' ? alt(body) : body});
                        });
                        await page.goto(app.url(`/index.php/${app.contextPath}`));
                        await idle(page);
                        if (where === 'first') {
                            await page.evaluate(() => {
                                const nav = document.querySelector('#navigationPrimary');
                                const li = [...nav.children].find((x) => x.querySelector('ul'));
                                nav.prepend(li);
                            });
                        }
                        if (mode.endsWith('-rtl')) {
                            // what a right-to-left locale's page carries (rtl.less keys on body[dir="rtl"])
                            await page.evaluate(() => { document.documentElement.dir = 'rtl'; document.body.dir = 'rtl'; });
                        }
                        const li = page.locator('#navigationPrimary > li', {has: page.locator('ul')});
                        const toggle = li.locator(':scope > a, :scope > button');
                        if (mode.startsWith('hover')) {
                            await toggle.hover();
                            await li.locator('ul a').first().hover();
                        } else if (mode.startsWith('keyboard')) {
                            await page.mouse.move(1, 899);
                            await toggle.focus();
                            await page.keyboard.press('Enter');
                            await page.waitForTimeout(300);
                            await page.keyboard.press('ArrowDown');
                            await page.waitForTimeout(300);
                        } else {
                            await page.locator('.pkp_site_nav_toggle').click();
                            await page.waitForTimeout(300);
                            await li.locator('ul a').first().focus();
                        }
                        const key = `${width}-${variant}-${where}-${mode}`;
                        out[key] = {...(await measure(page)), focused: await page.evaluate(() => document.activeElement && document.activeElement.textContent.trim()), url: page.url()};
                        const clip = width === 1280 ? {x: 0, y: 0, width: 1280, height: 420} : undefined;
                        await page.screenshot({path: require('path').join(process.cwd(), '.reports', process.env.PROBE_FEATURE, process.env.PROBE_AGENT, `${key}-${app.name}.png`), clip, fullPage: !clip});
                    } finally {
                        await close();
                    }
                }
            }
        }
    }
    record('nav', {line: app.line, ...out});
});
