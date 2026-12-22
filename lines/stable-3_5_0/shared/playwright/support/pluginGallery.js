// @ts-check
/**
 * @file shared/playwright/support/pluginGallery.js
 *
 * The Plugin Gallery's list for a U62 "Plugins management" test
 * (docs/specs/U62-plugins-management.md, scenario 6, footnotes sc and
 * td22). The gallery reads PKP's list from PKP's site, which the test
 * installs never reach (spec A1: the tab stays on "Loading"), so the test
 * writes a gallery XML of its own and puts it into the application's own
 * cache under the key `PluginGalleryDAO::getCachedDocument()` reads, with
 * the kept script `shared/playwright/checks/U62/I07B/gallery-cache.php`
 * (`put <xml file>` before the page opens, `forget` in the teardown; the
 * entry lasts 10 minutes). The script runs in the app checkout's root with
 * the fleet's `PKP_CONFIG_FILE`, the test configuration the worker servers
 * use (config-factory sets both variables).
 *
 * The cache is the installation's, read by every worker server and every
 * context of the app, so a test that stages a list runs alone (`@solo`)
 * and forgets it in a `finally`.
 *
 * The same for the three apps: one lib/pkp code path, one default gallery
 * address on OJS, OMP and OPS; the application's name and version in a
 * release's `<compatibility>` come from the script's own answer.
 */
const fs = require('fs');
const path = require('path');
const {execFileSync} = require('child_process');

const SCRIPT = path.resolve(__dirname, '../checks/U62/I07B/gallery-cache.php');

/**
 * Run the kept cache script with `args` in the app root; its last line is
 * a JSON answer `{op, app, version, urls, keys}`.
 *
 * @param {string[]} args
 * @returns {{op: string, app: string, version: string, urls: string[], keys: Record<string, any>}}
 */
function galleryCache(args) {
    const root = process.env.PKP_APP_ROOT;
    const config = process.env.PKP_CONFIG_FILE;
    if (!root || !config) throw new Error('pluginGallery: PKP_APP_ROOT and PKP_CONFIG_FILE must be set (run through the app config)');
    const out = execFileSync('php', [SCRIPT, ...args], {
        cwd: root,
        env: {...process.env, PKP_CONFIG_FILE: path.resolve(config)},
        encoding: 'utf8',
        timeout: 60_000,
    });
    const last = out.trim().split('\n').pop() || '';
    try {
        return JSON.parse(last);
    } catch {
        throw new Error(`pluginGallery: unexpected answer from gallery-cache.php ${args.join(' ')}: ${out}`);
    }
}

/**
 * The running application's gallery name and version (`ojs2`, `3.6.0.0`),
 * as a release's `<compatibility>` names them.
 *
 * @returns {{application: string, version: string}}
 */
function galleryApplication() {
    const {app, version} = galleryCache(['get']);
    return {application: app, version};
}

const xmlText = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * @typedef {object} GalleryRelease
 * @property {string} version e.g. `1.0.0.0`
 * @property {string} date `YYYY-MM-DD`
 * @property {string} compatible the application version the release names (`3.1.0.0`, or the running one)
 * @property {string|null} [notes] the release's `<description>` (null leaves it out; spec A19)
 */

/**
 * @typedef {object} GalleryEntry
 * @property {'generic'|'blocks'|string} category the `category` attribute
 * @property {string} product the `product` attribute (a run tag in it: no installed plugin's)
 * @property {string} name
 * @property {string} homepage
 * @property {string} summary
 * @property {string} description
 * @property {{name: string, institution?: string, email?: string}} maintainer
 * @property {GalleryRelease[]} releases
 */

/**
 * A gallery XML in the shape of PKP's list: one `<plugin>` per entry with
 * `<name>`, `<homepage>`, `<summary>`, `<description>`, `<maintainer>` and
 * its `<release>`s, each with `<package>` (a dead address: "Install" is
 * never pressed), `<compatibility>` and, unless `notes` is null, its
 * `<description>`.
 *
 * @param {string} application the gallery's application name (`galleryApplication()`)
 * @param {GalleryEntry[]} entries
 */
function galleryXml(application, entries) {
    const plugin = (e) => {
        const m = e.maintainer;
        const maint =
            `<maintainer><name>${xmlText(m.name)}</name>` +
            (m.institution !== undefined ? `<institution>${xmlText(m.institution)}</institution>` : '') +
            (m.email !== undefined ? `<email>${xmlText(m.email)}</email>` : '') +
            '</maintainer>';
        const releases = e.releases
            .map(
                (r) => `\t\t<release date="${xmlText(r.date)}" version="${xmlText(r.version)}" md5="00000000000000000000000000000000">
\t\t\t<package>http://127.0.0.1:9/${xmlText(e.product)}-${xmlText(r.version)}.tar.gz</package>
\t\t\t<compatibility application="${xmlText(application)}"><version>${xmlText(r.compatible)}</version></compatibility>
${r.notes === null || r.notes === undefined ? '' : `\t\t\t<description locale="en">${xmlText(r.notes)}</description>\n`}\t\t</release>`,
            )
            .join('\n');
        return `\t<plugin category="${xmlText(e.category)}" product="${xmlText(e.product)}">
\t\t<name locale="en">${xmlText(e.name)}</name>
\t\t<homepage>${xmlText(e.homepage)}</homepage>
\t\t<summary locale="en">${xmlText(e.summary)}</summary>
\t\t<description locale="en">${xmlText(e.description)}</description>
\t\t${maint}
${releases}
\t</plugin>`;
    };
    return `<?xml version="1.0"?>
<plugins xmlns="http://pkp.sfu.ca">
${entries.map(plugin).join('\n')}
</plugins>
`;
}

/**
 * Write `xml` into the test's own folder and put it into the
 * application's cache under every configured gallery address; returns the
 * script's answer (the keys with the stored length).
 *
 * @param {string} dir the test's own folder
 * @param {string} xml
 */
function stageGallery(dir, xml) {
    fs.mkdirSync(dir, {recursive: true});
    const file = path.join(dir, 'gallery.xml');
    fs.writeFileSync(file, xml);
    const answer = galleryCache(['put', file]);
    const stored = Object.values(answer.keys || {});
    if (!stored.length || stored.some((n) => !n)) throw new Error(`stageGallery: nothing stored: ${JSON.stringify(answer)}`);
    return answer;
}

/** Remove the staged list again (the installation's state before the put). */
function forgetGallery() {
    return galleryCache(['forget']);
}

module.exports = {galleryApplication, galleryXml, stageGallery, forgetGallery};
