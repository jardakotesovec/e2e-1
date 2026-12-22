<?php
// Kept check of the PR review of pkp/pkp-lib#13913 on `main` (crossref-ojs#127, pointer bump ojs#6136): what the
// Crossref file's <citation_list> carries for each kind of stored reference, built with the plugin's own export
// (validation off) and written to <outDir>/<case>.xml for validate.php. Run on a dataset fleet at the PR head and, on
// a fresh reset, at the base (the crossref submodule at its pointer): the same cases, compared file by file.
// Writes to the database: DOIs on (prefix 10.1234), Crossref chosen with a depositor, a DOI on OJS 17's current
// version, and per case that version's one reference (citations table). Reset the fleet after.
// A case stores what the import (ExtractPidsHelper, the OpenAlex lookup) or the structured edit form
// (CitationStructuredEditForm) leaves in a citation; `isStructured` is computed by the DAO as on any save.
// Usage: PKP_CONFIG_FILE=<the fleet's config> php drive.php <app root> <contextPath> <outDir>
$root = $argv[1];
define('INDEX_FILE_LOCATION', $root . '/index.php');
chdir($root);
require $root . '/lib/pkp/classes/cliTool/CommandLineTool.php';

use APP\core\Application;
use APP\facades\Repo;
use PKP\plugins\PluginRegistry;

class Pr13913Drive extends \PKP\cliTool\CommandLineTool
{
    private const RAW = 'Smith J, Doe A. A study of things. Journal of Tests. 2020;12(3):45-67.';

    public function cases(): array
    {
        $full = ['doi' => '10.1234/jot.2020.045', 'title' => 'A study of things', 'type' => 'journal-article',
            'authors' => [['givenName' => 'John', 'familyName' => 'Smith'], ['givenName' => 'Anna', 'familyName' => 'Doe']],
            'sourceName' => 'Journal of Tests', 'sourceType' => 'journal', 'sourceIssn' => '1234-5678',
            'volume' => '12', 'issue' => '3', 'firstPage' => '45', 'lastPage' => '67', 'date' => '2020-05-01'];
        return [
            // the import with nothing found: raw text only
            'm01-raw-only' => ['rawCitation' => self::RAW],
            // a DOI written in the reference (ExtractPidsHelper), no lookup data
            'm02-doi-only' => ['rawCitation' => self::RAW . ' doi:10.1234/jot.2020.045', 'doi' => '10.1234/jot.2020.045'],
            // the OpenAlex lookup's full record: structured
            'm03-structured' => ['rawCitation' => self::RAW . ' https://doi.org/10.1234/jot.2020.045'] + $full,
            // structured, first author without a given name (an organisation; the `??` the PR adds)
            'm04-structured-org-author' => ['rawCitation' => 'World Health Organization. Report. 2020. doi:10.1234/who.1'] + array_merge($full, ['doi' => '10.1234/who.1', 'authors' => [['familyName' => 'World Health Organization']]]),
            // a lookup record without authors (an editorial): not structured, partial data
            'm05-no-authors' => ['rawCitation' => 'Editorial. Journal of Tests. 2020;12(3):1. doi:10.1234/ed.1'] + array_merge($full, ['doi' => '10.1234/ed.1', 'authors' => null, 'title' => 'Editorial', 'firstPage' => '1']),
            // a book typed in the structured form, no identifier: not structured
            'm06-book-no-pid' => ['rawCitation' => 'Doe A. The Big Book. 2nd ed. Vancouver: PKP Press; 2019.', 'title' => 'The Big Book', 'type' => 'book',
                'authors' => [['givenName' => 'Anna', 'familyName' => 'Doe']], 'date' => '2019-01-01'],
            // typed in the structured form, no identifier: an ISSN without its checksum form, a long volume, "&"
            'm07-form-issn' => ['rawCitation' => 'Roe R. Paper. J Things. 2018;5:9.', 'title' => 'Paper', 'type' => 'journal-article', 'sourceIssn' => '1234 5678',
                'sourceName' => 'J Things', 'sourceType' => 'journal'],
            'm08-form-long-volume' => ['rawCitation' => 'Roe R. Paper. J Things. 2018;5:9.', 'title' => 'Paper', 'type' => 'journal-article',
                'volume' => 'Volume 5, Special issue on long volume names', 'issue' => 'Suppl. 1 & 2'],
            // typed in the form: an ISSN with a lower-case check digit, a volume of exactly 32 characters
            'm10-form-issn-x' => ['rawCitation' => 'Roe R. Paper. J Things. 2018;5:9.', 'title' => 'Paper', 'type' => 'journal-article', 'sourceIssn' => '0000-000x',
                'volume' => str_repeat('v', 32)],
            // a reference with markup (strip_tags), a DOI found
            'm09-markup' => ['rawCitation' => 'Lee K. <em>Italic title</em>. J X. 2021. <a href="https://doi.org/10.5555/x.1">https://doi.org/10.5555/x.1</a>', 'doi' => '10.5555/x.1'],
        ];
    }

    public function execute()
    {
        [$path, $outDir] = $this->argv;
        @mkdir($outDir, 0777, true);
        $contextDao = Application::getContextDAO();
        $context = $contextDao->getByPath($path);
        $root = dirname(INDEX_FILE_LOCATION);
        $context->setData('enableDois', true);
        $context->setData('doiPrefix', '10.1234');
        $context->setData('enabledDoiTypes', ['publication']);
        $context->setData('registrationAgency', 'crossrefplugin');
        $context->setData('citations', 'enable');
        $contextDao->updateObject($context);
        $context = $contextDao->getById($context->getId());
        PluginRegistry::loadCategory('generic', true, $context->getId());
        $generic = PluginRegistry::getPlugin('generic', 'crossrefplugin');
        $generic->updateSetting($context->getId(), 'enabled', true, 'bool');
        $generic->updateSetting($context->getId(), 'depositorName', 'Public Knowledge Project');
        $generic->updateSetting($context->getId(), 'depositorEmail', 'dbarnes@mailinator.com');
        PluginRegistry::loadCategory('importexport', true, $context->getId());
        $plugin = PluginRegistry::getPlugin('importexport', 'CrossrefExportPlugin');
        $out = ['crossref' => trim((string) @shell_exec('git -C ' . escapeshellarg("$root/plugins/generic/crossref") . ' rev-parse --short HEAD')), 'cases' => []];

        $workId = 17;
        $publication = Repo::submission()->get($workId)->getCurrentPublication();
        if (!$publication->getData('doiId')) {
            Repo::publication()->edit($publication, ['doiId' => Repo::doi()->mintDoi($context)]);
        }
        foreach ($this->cases() as $case => $data) {
            Repo::citation()->deleteByPublicationId($publication->getId());
            $citation = Repo::citation()->newDataObject(array_filter($data, fn ($v) => $v !== null) + ['publicationId' => $publication->getId(), 'seq' => 1]);
            $id = Repo::citation()->add($citation);
            $stored = Repo::citation()->get($id);
            $out['cases'][$case] = $this->build($plugin, $context, [Repo::submission()->get($workId)], $plugin->getSubmissionFilter(), "$outDir/$case.xml",
                '#<citation_list\b.*?</citation_list>#s', ['isStructured' => $stored->isStructured()]);
        }
        echo json_encode($out, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT), "\n";
    }

    private function build($plugin, $context, array $objects, string $filter, string $file, string $pattern, array $case): array
    {
        $warnings = [];
        set_error_handler(function (int $no, string $message, string $f, int $line) use (&$warnings) {
            $warnings[] = $message . ' (' . basename($f) . ':' . $line . ')';
            return true;
        });
        try {
            $errors = [];
            $xml = $plugin->exportXML($objects, $filter, $context, true, $errors);
            file_put_contents($file, $xml);
            preg_match_all($pattern, $xml, $m);
            $case['xml'] = $m[0];
        } catch (\Throwable $e) {
            $case['exception'] = get_class($e) . ': ' . substr($e->getMessage(), 0, 400) . ' at ' . basename($e->getFile()) . ':' . $e->getLine();
        } finally {
            restore_error_handler();
        }
        if ($warnings) {
            $case['warnings'] = array_slice(array_unique($warnings), 0, 5);
        }
        return $case;
    }
}

$tool = new Pr13913Drive(array_merge([$argv[0]], array_slice($argv, 2)));
$tool->execute();
