<?php
/**
 * Kept check for pkp/ojs#6289 (main) and #6288 (stable-3_5_0), for pkp/pkp-lib#4325: the PubMed
 * export's CopyrightInformation, CoiStatement and grant Objects. Plants a case's copyright, the
 * authors' competing interests and the funders on a published submission `pubmed.js` seeded, then
 * runs the PubMed tool's own export filter (with its bundled-DTD check) and prints
 * {"xml": ..., "errors": [...]} as JSON. Run from the app root with the test config:
 *   PKP_CONFIG_FILE=$PWD/config.test.inc.php php <this file> <json case file>
 * The case file: {"submissionId": n, "copyrightHolder": "..."|null, "copyrightYear": n|null,
 *   "authors": [{"givenName": "...", "familyName": "...", "competingInterests": "..."|null}],
 *   "funders": [{"name": {"en": "..."}, "grants": ["R01 ...", ...]}],
 *   "fundingPlugin": "stub"|"stub-off"|"absent"|"no-tables"   (stable-3_5_0 only: the funding plugin's tables, created here
 *   from its install migration's columns, and a stand-in registered as generic/FundingPlugin; the
 *   plugin's own code is never loaded; "stub-off" is the plugin installed and off for the journal, which
 *   the command line still registers)}
 * Main keeps funders in pkp-lib's own `funders` table (PKP\funder\Funder).
 */
define('INDEX_FILE_LOCATION', getcwd() . '/index.php');
require getcwd() . '/lib/pkp/classes/cliTool/CommandLineTool.php';

use APP\facades\Repo;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use PKP\db\DAORegistry;
use PKP\plugins\GenericPlugin;
use PKP\plugins\PluginRegistry;

class FundingPluginStandIn extends GenericPlugin
{
    /** "stub" stands for the plugin on for the journal, "stub-off" for it installed and turned off there */
    public function __construct(private bool $on)
    {
        parent::__construct();
    }

    public function getEnabled($contextId = null)
    {
        return $this->on;
    }

    public function getName()
    {
        return 'FundingPlugin';
    }

    public function getDisplayName()
    {
        return 'Funding (stand-in)';
    }

    public function getDescription()
    {
        return 'Stand-in for the PubMed review drive';
    }
}

class PubMedReviewDriver extends \PKP\cliTool\CommandLineTool
{
    public function execute(): void
    {
        $spec = json_decode(file_get_contents($this->argv[0]), true);
        $submission = Repo::submission()->get((int) $spec['submissionId']);
        $publication = $submission->getCurrentPublication();
        $locale = $publication->getData('locale');
        $onMain = class_exists('PKP\funder\Funder');

        // Copyright
        Repo::publication()->edit($publication, [
            'copyrightHolder' => [$locale => $spec['copyrightHolder'] ?? null],
            'copyrightYear' => $spec['copyrightYear'] ?? null,
        ]);

        // Authors: the first is the seeded one, renamed; the rest are added once and updated after
        $authors = array_values(iterator_to_array(Repo::author()->getCollector()->filterByPublicationIds([$publication->getId()])->getMany()));
        foreach ($spec['authors'] as $i => $a) {
            $props = [
                'givenName' => [$locale => $a['givenName']],
                'familyName' => [$locale => $a['familyName']],
                'competingInterests' => [$locale => $a['competingInterests'] ?? null],
            ];
            if (isset($authors[$i])) {
                Repo::author()->edit($authors[$i], $props);
            } else {
                $author = Repo::author()->newDataObject(array_merge($props, [
                    'publicationId' => $publication->getId(),
                    'email' => 'pubmed-review-' . $i . '@mail.test',
                    'includeInBrowse' => true,
                    'seq' => $i,
                    'userGroupId' => $authors[0]->getData('userGroupId'),
                ]));
                if ($onMain) {
                    $author->setData('contributorType', $authors[0]->getData('contributorType'));
                    $author->setData('contributorRoles', $authors[0]->getData('contributorRoles'));
                }
                Repo::author()->add($author);
            }
        }

        // Funders
        if ($onMain) {
            \PKP\funder\Funder::query()->where('submission_id', $submission->getId())->delete();
            foreach ($spec['funders'] as $seq => $f) {
                \PKP\funder\Funder::create([
                    'submissionId' => $submission->getId(),
                    'ror' => null,
                    'name' => $f['name'],
                    'grants' => array_map(fn ($n) => ['grantNumber' => $n], $f['grants']),
                    'seq' => $seq,
                ]);
            }
        } else {
            if (($spec['fundingPlugin'] ?? '') === 'no-tables') {
                // The plugin never installed: none of its tables (ojs#6288's second head checks for `funders`)
                foreach (['funder_award_settings', 'funder_awards', 'funder_settings', 'funders'] as $table) {
                    Schema::dropIfExists($table);
                }
                $spec['funders'] = [];
            }
            $this->createFundingTables($spec['funders'] !== []);
            $ids = !Schema::hasTable('funders') ? collect() : DB::table('funders')->where('submission_id', $submission->getId())->pluck('funder_id');
            if ($ids->isNotEmpty()) {
                DB::table('funder_settings')->whereIn('funder_id', $ids)->delete();
                DB::table('funder_awards')->whereIn('funder_id', $ids)->delete();
                DB::table('funders')->whereIn('funder_id', $ids)->delete();
            }
            foreach ($spec['funders'] as $f) {
                $funderId = DB::table('funders')->insertGetId([
                    'funder_identification' => '',
                    'submission_id' => $submission->getId(),
                    'context_id' => $submission->getData('contextId'),
                ], 'funder_id');
                // The plugin's FunderDAO stores funderName as an additional (unlocalized) field
                DB::table('funder_settings')->insert(['funder_id' => $funderId, 'locale' => '', 'setting_name' => 'funderName', 'setting_value' => reset($f['name']), 'setting_type' => 'string']);
                foreach ($f['grants'] as $n) {
                    DB::table('funder_awards')->insert(['funder_id' => $funderId, 'funder_award_number' => $n]);
                }
            }
            $mode = $spec['fundingPlugin'] ?? 'absent';
            if ($mode === 'stub' || $mode === 'stub-off') {
                // As the command line registers it: every generic plugin on disk, whatever the journal's setting
                $plugins = &PluginRegistry::getPlugins();
                $plugins['generic']['FundingPlugin'] = new FundingPluginStandIn($mode === 'stub');
            }
        }

        // Export through the tool's own filter and DTD check
        PluginRegistry::loadCategory('importexport');
        $plugin = PluginRegistry::getPlugin('importexport', 'PubMedExportPlugin');
        $filterDao = DAORegistry::getDAO('FilterDAO');
        $filters = $filterDao->getObjectsByGroup('article=>pubmed-xml');
        $filter = array_shift($filters);
        libxml_use_internal_errors(true);
        $doc = $plugin->executeExportFilter($filter, [Repo::submission()->get($submission->getId())]);
        $errors = array_values(array_map(fn ($e) => trim($e->message), array_filter(libxml_get_errors(), fn ($e) => $e->level == LIBXML_ERR_ERROR || $e->level == LIBXML_ERR_FATAL)));
        echo json_encode(['xml' => $doc->saveXML(), 'errors' => $errors], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), "\n";
    }

    /** The columns of the funding plugin's install migration (pkp/funding stable-3_5_0, SchemaMigration) */
    private function createFundingTables(bool $needed): void
    {
        if (!$needed && !Schema::hasTable('funders')) {
            return;
        }
        if (!Schema::hasTable('funders')) {
            Schema::create('funders', function (Blueprint $table) {
                $table->bigInteger('funder_id')->autoIncrement();
                $table->string('funder_identification', 255);
                $table->bigInteger('submission_id');
                $table->bigInteger('context_id');
            });
        }
        if (!Schema::hasTable('funder_settings')) {
            Schema::create('funder_settings', function (Blueprint $table) {
                $table->bigIncrements('funder_setting_id');
                $table->bigInteger('funder_id');
                $table->string('locale', 14)->default('');
                $table->string('setting_name', 255);
                $table->longText('setting_value')->nullable();
                $table->string('setting_type', 6);
                $table->unique(['funder_id', 'locale', 'setting_name'], 'funder_settings_f_l_s_pkey');
            });
        }
        if (!Schema::hasTable('funder_awards')) {
            Schema::create('funder_awards', function (Blueprint $table) {
                $table->bigInteger('funder_award_id')->autoIncrement();
                $table->bigInteger('funder_id');
                $table->string('funder_award_number', 255);
            });
        }
    }
}

$tool = new PubMedReviewDriver($argv ?? []);
$tool->execute();
