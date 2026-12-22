<?php
// Kept check of the PR review of pkp/pkp-lib#13913 on 3.5 and 3.4 (crossrefReferenceLinking#54 / #55, the plugin
// from the plugin gallery, not bundled): what the Crossref file's <citation_list> carries for each kind of reference,
// and what the plugin adds after each reference on the article page. The plugin is copied into the line's
// checkout by run35.sh (and removed after), so the app loads it as an installed generic plugin.
// Writes to the database: DOIs on (prefix 10.1234), Crossref chosen with a depositor and a username/password (the
// plugin's condition; nothing is deposited), references on, the plugin on, OJS <work>'s current version's reference
// list (CitationDAO::importCitations, as the metadata form does) and a Crossref DOI (`crossref::doi`, what the
// plugin stores from getResolvedRefs) on some of them. Reset the fleet after.
// Out: <outDir>/deposit.xml (the export, validation off) and JSON on stdout: per reference the raw text, the stored
// Crossref DOI, what the deposit holds and what the article page hook prints.
// Usage: PKP_CONFIG_FILE=<the fleet's config> php drive35.php <app root> <contextPath> <outDir> <work id|auto>
$root = $argv[1];
define('INDEX_FILE_LOCATION', $root . '/index.php');
chdir($root);
require $root . '/lib/pkp/classes/cliTool/CommandLineTool.php';

use APP\core\Application;
use APP\facades\Repo;
use PKP\db\DAORegistry;
use PKP\plugins\PluginRegistry;

class Pr13913Drive35 extends \PKP\cliTool\CommandLineTool
{
    // [raw reference, Crossref DOI stored by the plugin or null]
    public const REFERENCES = [
        'r01-plain' => ['Smith J. A study of things. Journal of Tests. 2020;12(3):45-67.', null],
        'r02-crossref-only' => ['Doe A. Another study. Journal of Tests. 2019;11:1-9.', '10.1234/jot.2019.001'],
        'r03-written-doi' => ['Roe R. Written DOI. J X. 2018;5:9. doi:10.1234/jx.2018.9', null],
        'r04-written-link-same' => ['Lee K. Link. J X. 2021. https://doi.org/10.1234/jx.2021.1', '10.1234/jx.2021.1'],
        'r05-case-differs' => ['Kim S. Case. J X. 2021. https://doi.org/10.1234/JX.2021.CASE', '10.1234/jx.2021.case'],
        'r06-written-prefix-of-other' => ['Book chapter. In: Big Book. 2020. doi:10.1007/978-3-030-12345-6_7', '10.1007/978-3-030-12345-6'],
        'r07-written-differs' => ['Poe E. Different. J X. 2017. doi:10.1234/jx.wrong.1', '10.1234/jx.right.1'],
        'r08-written-in-parens' => ['Moe M. Parens. J X. 2016 (doi:10.1234/jx.2016.(1)2).', null],
        'r09-written-in-brackets' => ['Noe N. Brackets. J X. 2015. [doi:10.1234/jx.2015.3]', null],
        'r10-written-urlencoded' => ['Old O. SICI. J X. 1999. https://doi.org/10.1002/%28SICI%291097-0258%2819980815%2917%3A15%3C1661%3A%3AAID-SIM968%3E3.0.CO%3B2-2', null],
        'r11-written-no-colon' => ['Pen P. No colon. J X. 2014. DOI 10.1234/jx.2014.4', null],
        'r12-written-dx' => ['Dix D. Dx. J X. 2013. http://dx.doi.org/10.1234/jx.2013.5.', null],
    ];

    public function execute()
    {
        [$path, $outDir, $workId] = $this->argv;
        @mkdir($outDir, 0777, true);
        $contextDao = Application::getContextDAO();
        $context = $contextDao->getByPath($path);
        $contextId = $context->getId();
        $context->setData('enableDois', true);
        $context->setData('doiPrefix', '10.1234');
        $context->setData('enabledDoiTypes', ['publication']);
        $context->setData('registrationAgency', 'crossrefplugin');
        $context->setData('citations', 'enable');
        $contextDao->updateObject($context);
        $context = $contextDao->getById($contextId);

        PluginRegistry::loadCategory('generic', true, $contextId);
        $crossref = PluginRegistry::getPlugin('generic', 'crossrefplugin');
        $crossref->updateSetting($contextId, 'enabled', true, 'bool');
        foreach (['depositorName' => 'Public Knowledge Project', 'depositorEmail' => 'dbarnes@mailinator.com', 'username' => 'u', 'password' => 'p', 'testMode' => true] as $k => $v) {
            $crossref->updateSetting($contextId, $k, $v);
        }
        $crl = PluginRegistry::getPlugin('generic', 'crossrefreferencelinkingplugin');
        if (!$crl) {
            throw new Exception('crossrefReferenceLinking not loaded: is it copied and installed?');
        }
        $crl->updateSetting($contextId, 'enabled', true);
        // The copy's commit, written by run35.sh
        $out = ['crl' => trim((string) @file_get_contents(dirname(INDEX_FILE_LOCATION) . '/plugins/generic/crossrefReferenceLinking/.ref')), 'refs' => []];

        if ($workId === 'auto') {
            // The first published article of the journal
            $workId = Repo::submission()->getCollector()->filterByContextIds([$contextId])->filterByStatus([\PKP\submission\PKPSubmission::STATUS_PUBLISHED])->getIds()->sort()->first();
        }
        $out['work'] = (int) $workId;
        $submission = Repo::submission()->get((int) $workId);
        $publication = $submission->getCurrentPublication();
        if (!$publication->getData('doiId')) {
            // 3.5 and 3.4 mint a publication's DOI through mintPublicationDoi(), which stores it on the publication
            $doiId = Repo::doi()->mintPublicationDoi($publication, $submission, $context);
            Repo::publication()->edit($publication, ['doiId' => $doiId]);
            $publication = Repo::publication()->get($publication->getId());
        }
        $raw = implode("\n", array_column(self::REFERENCES, 0));
        Repo::publication()->edit(Repo::publication()->get($publication->getId()), ['citationsRaw' => $raw]);
        $citationDao = DAORegistry::getDAO('CitationDAO');
        $citationDao->importCitations($publication->getId(), $raw);
        $citations = $citationDao->getByPublicationId($publication->getId());
        $citations = is_object($citations) && method_exists($citations, 'toArray') ? $citations->toArray() : iterator_to_array($citations);
        $keys = array_keys(self::REFERENCES);
        $byCase = [];
        foreach (array_values($citations) as $i => $citation) {
            $case = $keys[$i];
            [$rawRef, $crossrefDoi] = self::REFERENCES[$case];
            if ($crossrefDoi) {
                $citation->setData($crl->getCitationDoiSettingName(), $crossrefDoi);
                $citationDao->updateObject($citation);
            }
            $byCase[$case] = $citation->getId();
            // What the plugin prints after the reference on the article page: the hook with a stand-in for the
            // template fetch, which renders displayDOI.tpl ("DOI: <a href=…>…</a>") with this URL.
            $smarty = new class () {
                public array $vars = [];
                public function assign($k, $v) { $this->vars[$k] = $v; }
                public function fetch($t) { return 'DOI: ' . $this->vars['crossrefFullUrl']; }
            };
            $output = '';
            // Read back through the publication's list (3.5's CitationDAO::getById() fails on its own row type)
            $reread = $citationDao->getByPublicationId($publication->getId());
            $reread = is_object($reread) && method_exists($reread, 'toArray') ? $reread->toArray() : iterator_to_array($reread);
            $stored = current(array_filter($reread, fn ($c) => $c->getId() == $citation->getId()));
            $crl->displayReferenceDOI('Templates::Article::Details::Reference', [['citation' => $stored], &$smarty, &$output]);
            $out['refs'][$case] = ['key' => $citation->getId(), 'stored raw' => $stored->getRawCitation(), 'crossref::doi' => $stored->getData($crl->getCitationDoiSettingName()),
                'extractDoi' => method_exists($crl, 'extractDoi') ? $crl->extractDoi($stored->getRawCitation()) : '(no extractDoi at this ref)', 'page adds' => $output];
        }

        PluginRegistry::loadCategory('importexport', true, $contextId);
        $export = PluginRegistry::getPlugin('importexport', 'CrossrefExportPlugin');
        $warnings = [];
        set_error_handler(function (int $no, string $message, string $f, int $line) use (&$warnings) {
            $warnings[] = $message . ' (' . basename($f) . ':' . $line . ')';
            return true;
        });
        try {
            $errors = [];
            $xml = $export->exportXML([Repo::submission()->get((int) $workId)], $export->getSubmissionFilter(), $context, true, $errors);
            file_put_contents("$outDir/deposit.xml", $xml);
            foreach ($byCase as $case => $id) {
                preg_match('#<citation key="' . $id . '">(.*?)</citation>#s', $xml, $m);
                $out['refs'][$case]['deposit'] = preg_replace('/\s*\n\s*/', '', $m[1] ?? '(none)');
            }
        } catch (\Throwable $e) {
            $out['exception'] = get_class($e) . ': ' . substr($e->getMessage(), 0, 400) . ' at ' . basename($e->getFile()) . ':' . $e->getLine();
        } finally {
            restore_error_handler();
        }
        $out['warnings'] = array_slice(array_unique($warnings), 0, 8);
        echo json_encode($out, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT), "\n";
    }
}

$tool = new Pr13913Drive35(array_merge([$argv[0]], array_slice($argv, 2)));
$tool->execute();
