// U62 I1: a minimal theme plugin package of our own (no third-party code), built at run time, that ships its own
// `locale/en/locale.po` (its name and description are locale keys, read with __() as gallery themes do). Its parent
// is the app's "Default Theme". `withLocale: false` builds the same theme with literal strings and no locale folder,
// the control. Requiring this runs nothing.
const fs = require('fs');
const path = require('path');
const {execFileSync} = require('child_process');

/** A theme's names from its product name (lower-case letters and digits). */
function themeNames(product) {
    const className = `${product.charAt(0).toUpperCase()}${product.slice(1)}ThemePlugin`;
    return {product, className, id: className.toLowerCase(), nameKey: `plugins.themes.${product}.name`, descKey: `plugins.themes.${product}.description`};
}

/**
 * Build the package and return its path.
 * @param {string} outDir
 * @param {{product: string, displayName: string, withLocale?: boolean}} spec
 */
function buildTheme(outDir, {product, displayName, withLocale = true}) {
    const {className, nameKey, descKey} = themeNames(product);
    const description = 'A scratch theme of the U62 I1 claim check: the Default Theme' + (withLocale ? ', with a locale file of its own.' : ', with no locale folder.');
    const src = path.join(outDir, `src-${product}`);
    fs.rmSync(src, {recursive: true, force: true});
    const str = (key, text) => (withLocale ? `__('${key}')` : `'${text}'`);
    const files = {
        'version.xml': `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE version SYSTEM "../../../lib/pkp/dtd/pluginVersion.dtd">
<version>
	<application>${product}</application>
	<type>plugins.themes</type>
	<release>1.0.0.0</release>
	<date>2026-12-14</date>
	<lazy-load>1</lazy-load>
	<class>${className}</class>
</version>
`,
        [`${className}.php`]: `<?php
namespace APP\\plugins\\themes\\${product};

use PKP\\plugins\\ThemePlugin;

class ${className} extends ThemePlugin
{
    public function init()
    {
        $this->setParent('defaultthemeplugin');
    }

    public function getDisplayName()
    {
        return ${str(nameKey, displayName)};
    }

    public function getDescription()
    {
        return ${str(descKey, description)};
    }
}
`,
        'index.php': `<?php
require_once __DIR__ . '/${className}.php';
return new \\APP\\plugins\\themes\\${product}\\${className}();
`,
    };
    if (withLocale) {
        files['locale/en/locale.po'] = `msgid ""
msgstr ""
"Project-Id-Version: \\n"
"Language: en\\n"
"MIME-Version: 1.0\\n"
"Content-Type: text/plain; charset=UTF-8\\n"
"Content-Transfer-Encoding: 8bit\\n"

msgid "${nameKey}"
msgstr "${displayName}"

msgid "${descKey}"
msgstr "${description}"
`;
    }
    for (const [rel, body] of Object.entries(files)) {
        const file = path.join(src, product, rel);
        fs.mkdirSync(path.dirname(file), {recursive: true});
        fs.writeFileSync(file, body);
    }
    const out = path.join(outDir, `${product}.tar.gz`);
    execFileSync('tar', ['--format', 'ustar', '-czf', out, '-C', src, product], {env: {...process.env, COPYFILE_DISABLE: '1'}});
    return out;
}

/** The theme's folder under the app root if it is there (null otherwise). */
function themeFolder(appRoot, product) {
    const dir = path.join(appRoot, 'plugins', 'themes', product);
    return fs.existsSync(dir) ? dir : null;
}

module.exports = {themeNames, buildTheme, themeFolder};
