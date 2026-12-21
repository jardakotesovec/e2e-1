// U62 I1221: a generic plugin package of our own (no third-party code), built at run time, in two releases.
//   1.0.0.0  its install migration <C>Migration (the class getInstallMigration() returns) has up() only;
//   1.0.1.0  <C>Migration gains a method, extra(), which up() now calls too; its upgrade.xml names one migration,
//            <C>UpgradeMigration (a class 1.0.0.0 does not have), whose up() calls (new <C>Migration())->extra().
// So when the 1.0.0.0 copy of <C>Migration is already in memory on the upgrade request, the upgrade step throws a PHP
// Error ("Call to undefined method …::extra()"), not an Exception. A modern plugin: namespaced, autoloaded, no
// index.php (`index: true` adds one, which requires the plugin class file and returns an instance, the older
// shape). Every class appends one JSON line per event to `markerFile` (an absolute path baked into the package,
// since a web request cannot read our env): register (on a plugin save/install request: is <C>Migration loaded
// already, and which copy), up, extra, upgrade-up, threw, and postInstall (this plugin's own Installer::postInstall
// callback, added after the core's updateSchema: the hook's result and the installer's error string so far, which
// shows another plugin's failed install migration, such as Static Pages' `static_pages` table, on that request).
// Requiring this runs nothing.
const fs = require('fs');
const path = require('path');
const {execFileSync} = require('child_process');

const cap = (s) => `${s[0].toUpperCase()}${s.slice(1)}`;

/** A package's names from its product name (lower-case letters and digits). */
function names(product) {
    const C = cap(product);
    return {product, C, id: `${C}Plugin`.toLowerCase(), ns: `APP\\plugins\\generic\\${product}`};
}

/**
 * Build one release and return {file, src, md5}.
 * @param {string} dir output folder
 * @param {{product: string, version: '1.0.0.0'|'1.0.1.0', displayName: string, markerFile: string, index?: boolean}} spec
 */
function build(dir, {product, version, displayName, markerFile, index = false}) {
    const {C, ns} = names(product);
    const newer = version !== '1.0.0.0';
    const M = JSON.stringify(markerFile);
    const src = path.join(dir, `src-${product}-${version}`);
    fs.rmSync(src, {recursive: true, force: true});
    const markFn = (cls) => `
    private static function mark(string $what, array $more = []): void
    {
        file_put_contents(${M}, json_encode(array_merge([
            'product' => '${product}',
            'what' => $what,
            'class' => '${cls}',
            'classV' => '${version}',
            'uri' => $_SERVER['REQUEST_URI'] ?? PHP_SAPI,
            't' => microtime(true),
        ], $more)) . "\\n", FILE_APPEND);
    }
`;
    const files = {
        'version.xml': `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE version SYSTEM "../../../lib/pkp/dtd/pluginVersion.dtd">
<version>
	<application>${product}</application>
	<type>plugins.generic</type>
	<release>${version}</release>
	<date>2026-12-21</date>
	<lazy-load>1</lazy-load>
	<class>${C}Plugin</class>
</version>
`,
        [`${C}Plugin.php`]: `<?php
namespace ${ns};

use PKP\\install\\Installer;
use PKP\\plugins\\GenericPlugin;
use PKP\\plugins\\Hook;

class ${C}Plugin extends GenericPlugin
{
    public function register($category, $path, $mainContextId = null)
    {
        $result = parent::register($category, $path, $mainContextId);
        $uri = $_SERVER['REQUEST_URI'] ?? '';
        if (preg_match('/save-upload-plugin|upgrade-plugin|install-plugin/', $uri)) {
            $loaded = class_exists(${C}Migration::class, false);
            $via = [];
            foreach (array_slice(debug_backtrace(DEBUG_BACKTRACE_IGNORE_ARGS, 9), 1, 8) as $f) {
                $via[] = (isset($f['class']) ? substr(strrchr('\\\\' . $f['class'], '\\\\'), 1) . '::' : '') . $f['function'];
            }
            self::mark('register', [
                'via' => implode(' < ', $via),
                'migrationClassLoaded' => $loaded,
                'migrationCopy' => $loaded ? ${C}Migration::V : null,
                'migrationHasExtra' => $loaded ? method_exists(${C}Migration::class, 'extra') : null,
            ]);
        }
        Hook::add('Installer::postInstall', function ($hookName, $args) {
            $installer = $args[0];
            self::mark('postInstall', [
                'result' => (bool) $args[1],
                'error' => $installer instanceof Installer ? (string) $installer->getErrorString() : null,
            ]);
            return Hook::CONTINUE;
        });
        return $result;
    }
${markFn(`${C}Plugin`)}
    public function getDisplayName()
    {
        return '${displayName}';
    }

    public function getDescription()
    {
        return 'U62 I1221 scratch plugin, version ${version}.';
    }

    public function getInstallMigration()
    {
        return new ${C}Migration();
    }
}
`,
        [`${C}Migration.php`]: `<?php
namespace ${ns};

use Illuminate\\Database\\Migrations\\Migration;
use Illuminate\\Database\\Schema\\Blueprint;
use Illuminate\\Support\\Facades\\Schema;

class ${C}Migration extends Migration
{
    public const V = '${version}';
${markFn(`${C}Migration`)}
    public function up(): void
    {
        self::mark('up');
        if (!Schema::hasTable('${product}_t')) {
            Schema::create('${product}_t', function (Blueprint $table) {
                $table->bigIncrements('id');
            });
        }
${newer ? `        $this->extra();
` : ''}    }
${newer ? `
    /** The step this release adds (table ${product}_n). */
    public function extra(): void
    {
        self::mark('extra');
        if (!Schema::hasTable('${product}_n')) {
            Schema::create('${product}_n', function (Blueprint $table) {
                $table->bigIncrements('id');
            });
        }
    }
` : ''}
    public function down(): void
    {
    }
}
`,
    };
    if (index) {
        files['index.php'] = `<?php
require_once __DIR__ . '/${C}Plugin.php';
return new \\${ns}\\${C}Plugin();
`;
    }
    if (newer) {
        files[`${C}UpgradeMigration.php`] = `<?php
namespace ${ns};

use Illuminate\\Database\\Migrations\\Migration;

class ${C}UpgradeMigration extends Migration
{
${markFn(`${C}UpgradeMigration`)}
    public function up(): void
    {
        $loaded = class_exists(${C}Migration::class, false);
        self::mark('upgrade-up', ['installMigrationCopy' => $loaded ? ${C}Migration::V : 'not loaded yet']);
        try {
            (new ${C}Migration())->extra();
        } catch (\\Throwable $e) {
            self::mark('threw', ['type' => get_class($e), 'message' => $e->getMessage()]);
            throw $e;
        }
    }

    public function down(): void
    {
    }
}
`;
        files['upgrade.xml'] = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE install SYSTEM "../../../lib/pkp/dtd/install.dtd">
<install version="${version}">
	<migration class="${ns}\\${C}UpgradeMigration" />
</install>
`;
    }
    for (const [rel, body] of Object.entries(files)) {
        const f = path.join(src, product, rel);
        fs.mkdirSync(path.dirname(f), {recursive: true});
        fs.writeFileSync(f, body);
    }
    const file = path.join(dir, `${product}-${version}.tar.gz`);
    execFileSync('tar', ['--format', 'ustar', '-czf', file, '-C', src, product], {env: {...process.env, COPYFILE_DISABLE: '1'}});
    const md5 = execFileSync('md5sum', [file], {encoding: 'utf8'}).split(' ')[0];
    return {file, src: path.join(src, product), md5};
}

module.exports = {names, build};
