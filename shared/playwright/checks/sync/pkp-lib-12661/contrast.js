// PR review of pkp/pkp-lib#12661 part 2 (pkp/browse#20, pkp/ojs#6070, pkp/omp#2657, pkp/ops#1584): the
// Default Theme's reader colours. On PKP's default test dataset, with the "Browse" block placed in the
// sidebar (OJS and OPS also enable it), a visitor opens a nested category's page, "About", the
// registration page (submitted empty, for its error box) and, on OMP, a book's page. Read per element: the
// text colour composited over its background, the contrast ratio, the link's hover colour, and the
// breadcrumb's and the block's current entry (left border, padding, cursor). The compiled stylesheet's
// rules for the carousel arrows and the PDF viewer's notice are kept too. Walked at the PR heads and at
// their base (the app tips); the theme's compiled CSS cache is cleared before each walk.
//   rm -f checkouts/{ojs,omp,ops}/cache/*-stylesheet-*.css
//   (3.5: PKP_E2E_LINE=stable-3_5_0 CATEGORY=comp-sci CATEGORY_OPS=cultural-history in front)
//   PKP_E2E_DATASET=1 PROBE_FEATURE=pr12661 PROBE_AGENT=c1 PROBE_RUN=head node bin/probe.js all shared/playwright/checks/sync/pkp-lib-12661/contrast.js
const {forEachApp, launch, record, idle, sql} = require('../../../probe');

const CATEGORY_PAGE = {ojs: 'catalog/category', omp: 'catalog/category', ops: 'preprints/category'};
// A nested category of the dataset: 3.5's has no "computer-vision" (CATEGORY=comp-sci there).
const CATEGORY = process.env.CATEGORY || 'computer-vision';

/** In the page: each element's colour, composited over the first opaque background up the tree. */
function readStyles(selectors) {
    const parse = (c) => {
        const m = c.match(/rgba?\(([^)]+)\)/);
        if (!m) return null;
        const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
        return {r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1};
    };
    const over = (fg, bg) => ({r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1});
    const lum = (c) => {
        const f = (v) => {
            v /= 255;
            return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
        };
        return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
    };
    const background = (el) => {
        const stack = [];
        for (let e = el; e; e = e.parentElement) {
            const bg = parse(getComputedStyle(e).backgroundColor);
            if (bg && bg.a > 0) {
                stack.push(bg);
                if (bg.a === 1) break;
            }
        }
        let out = {r: 255, g: 255, b: 255, a: 1};
        for (const bg of stack.reverse()) out = over(bg, out);
        return out;
    };
    const hex = (c) => '#' + [c.r, c.g, c.b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
    const out = {};
    for (const [key, sel] of Object.entries(selectors)) {
        const el = document.querySelector(sel);
        if (!el) {
            out[key] = null;
            continue;
        }
        const cs = getComputedStyle(el);
        const bg = background(el);
        const fg = over(parse(cs.color), bg);
        const l1 = lum(fg);
        const l2 = lum(bg);
        out[key] = {
            text: el.textContent.replace(/\s+/g, ' ').trim().slice(0, 40),
            color: cs.color,
            onBackground: hex(bg),
            seenAs: hex(fg),
            ratio: Math.round(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)) * 100) / 100,
            borderLeft: cs.borderLeftWidth + ' ' + cs.borderLeftStyle + ' ' + cs.borderLeftColor,
            paddingLeft: cs.paddingLeft,
            cursor: cs.cursor,
        };
    }
    return out;
}

forEachApp(async (app) => {
    const t = app.contextTables;
    const ctx = Number(sql(app, `SELECT ${t.id} FROM ${t.table} WHERE path = '${app.contextPath}'`));
    // Place the "Browse" block (the dataset places no block; OJS and OPS have the plugin off).
    sql(app, `DELETE FROM ${t.settings} WHERE ${t.id} = ${ctx} AND setting_name = 'sidebar'`);
    sql(app, `INSERT INTO ${t.settings} (${t.id}, locale, setting_name, setting_value) VALUES (${ctx}, '', 'sidebar', '["browseblockplugin"]')`);
    for (const [name, value, type] of [['enabled', '1', 'bool'], ['context', '1', 'int'], ['seq', '1', 'int'], ['browseCategories', '1', 'bool']]) {
        sql(app, `DELETE FROM plugin_settings WHERE plugin_name = 'browseblockplugin' AND context_id = ${ctx} AND setting_name = '${name}'`);
        sql(app, `INSERT INTO plugin_settings (plugin_name, context_id, setting_name, setting_value, setting_type) VALUES ('browseblockplugin', ${ctx}, '${name}', '${value}', '${type}')`);
    }
    const base = `/index.php/${app.contextPath}`;
    const facts = {app: app.name};
    const {page, close} = await launch(app);
    try {
        // A nested category's page: the block's current entry and the breadcrumb's last step.
        await page.goto(`${base}/${CATEGORY_PAGE[app.name]}/${process.env[`CATEGORY_${app.name.toUpperCase()}`] || CATEGORY}`);
        await idle(page);
        facts.category = await page.evaluate(readStyles, {
            blockCurrent: '.block_browse .current a, .block_browse a.current',
            blockOther: '.block_browse li:not(.current) > a:not(.current)',
            breadcrumbCurrent: '.cmp_breadcrumbs .current',
            breadcrumbLink: '.cmp_breadcrumbs a',
            blockHeader: '.block_browse .category_header, .block_browse .title',
        });
        // A link's hover colour (the issue's 3.81:1 case).
        const link = page.locator('.cmp_breadcrumbs a').first();
        await link.hover();
        await page.waitForTimeout(500);
        facts.category.breadcrumbLinkHover = (await page.evaluate(readStyles, {x: '.cmp_breadcrumbs a:hover'})).x;
        await page.mouse.move(0, 0);

        await page.goto(`${base}/about`);
        await idle(page);
        facts.about = await page.evaluate(readStyles, {breadcrumbCurrent: '.cmp_breadcrumbs .current'});

        // The registration page: its links, then its error box after an empty submit.
        await page.goto(`${base}/user/register`);
        await idle(page);
        facts.register = await page.evaluate(readStyles, {
            loginLink: '.page_register a[href*="login"]:not(.pkp_navigation_user a)',
            privacyLink: '.page_register a[href*="privacy"]',
            breadcrumbHome: '.cmp_breadcrumbs a',
        });
        // Past the browser's own "required" check, so that the server answers with its error box.
        await page.evaluate(() => document.querySelectorAll('.page_register form').forEach((f) => (f.noValidate = true)));
        await page.locator('.page_register button[type="submit"], .page_register .submit').first().click();
        await page.waitForLoadState('load');
        await idle(page);
        facts.register.after = await page.evaluate(readStyles, {
            formErrors: '#formErrors',
            fieldError: '.pkp_form .fields .error, .pkp_form_error',
        });

        if (app.name === 'omp') {
            const id = sql(app, `SELECT s.submission_id FROM submissions s JOIN publications p ON p.publication_id = s.current_publication_id WHERE p.status = 3 ORDER BY 1 LIMIT 1`);
            await page.goto(`${base}/catalog/book/${id}`);
            await idle(page);
            facts.book = await page.evaluate(readStyles, {
                sideLabel: '.obj_monograph_full .entry_details .label',
                formatLabel: '.obj_monograph_full .publication_format .label, .obj_monograph_full .sub_item .label',
            });
        }

        // The compiled stylesheet's rules for what the dataset does not render.
        const cssHref = await page.locator('link[rel="stylesheet"][href*="name=stylesheet"]').first().getAttribute('href');
        const css = await (await page.request.get(cssHref)).text();
        const rules = (re) => (css.match(new RegExp(`[^}]*(${re})[^{]*\\{[^}]*\\}`, 'g')) || []).map((r) => r.trim().replace(/\s+/g, ' ')).slice(0, 6);
        facts.css = {
            swiper: rules('\\.swiper-button-next'),
            pdfNotice: rules('\\.galley_view_notice_message'),
            blockCurrent: rules('\\.block_browse[^{]*current|sidebar[^{]*current|\\.pkp_block[^{]*current'),
            bareCurrent: (css.match(/(^|[},])\s*\.current\s*\{[^}]*\}/g) || []).slice(0, 3),
            important: (css.match(/!important/g) || []).length,
        };
        facts.inlineCurrentStyle = await page.evaluate(() => [...document.querySelectorAll('style')].some((s) => /\.current\s*\{/.test(s.textContent)));
        record('contrast', facts);
        console.log(JSON.stringify(facts));
    } finally {
        await close();
    }
});
