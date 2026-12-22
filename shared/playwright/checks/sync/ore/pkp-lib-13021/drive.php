<?php
// Kept check of the PR review of pkp/pkp-lib#13021 on `ore` (pkp-lib#14023, the HasMetadataBlocks interface; ojs#6243,
// lib/pkp to it and plugins/generic/crossref 4557b97 → e4920c3, the Crossref 5.5.0 schema): does the Crossref export
// still build on `ore`, where the upgrade tool runs nothing (both branches 3.6.0.0), so an existing site such as ORE's
// keeps its filter groups at crossref5.4.0.xsd unless something reinstalls the plugin's filterConfig.xml?
// For each state of the three Crossref filter groups' output_type ("as installed" by the fleet, then forced to 5.4.0 as
// ORE's database has them), the article, issue and peer review files are built with the plugin's own exportXML(), and
// the root namespace, the contributors block, exceptions and PHP warnings are recorded.
// Writes to the database: DOIs on (prefix 10.1234, articles, issues, peer reviews), Crossref chosen with a depositor,
// a DOI on work 17, its issue and a completed review of work 10, work 17's first author given the roles Author and
// Translator and two CRediT roles, the filter groups' output_type. Reset the fleet after.
// Usage: PKP_CONFIG_FILE=<the fleet's config> php drive.php <app root> <contextPath> <outDir>
$root = $argv[1];
define('INDEX_FILE_LOCATION', $root . '/index.php');
chdir($root);
require $root . '/lib/pkp/classes/cliTool/CommandLineTool.php';

use APP\core\Application;
use APP\facades\Repo;
use Illuminate\Support\Facades\DB;
use PKP\author\contributorRole\ContributorRole;
use PKP\author\contributorRole\ContributorRoleIdentifier;
use PKP\plugins\PluginRegistry;
use PKP\submission\reviewAssignment\ReviewAssignment;

class Pr13021OreDrive extends \PKP\cliTool\CommandLineTool
{
    public function execute()
    {
        [$path, $outDir] = $this->argv;
        @mkdir($outDir, 0777, true);
        $contextDao = Application::getContextDAO();
        $context = $contextDao->getByPath($path);
        $context->setData('enableDois', true);
        $context->setData('doiPrefix', '10.1234');
        $context->setData('enabledDoiTypes', ['publication', 'issue', 'peerReview']);
        $context->setData('registrationAgency', 'crossrefplugin');
        $contextDao->updateObject($context);
        $context = $contextDao->getById($context->getId());
        PluginRegistry::loadCategory('generic', true, $context->getId());
        $generic = PluginRegistry::getPlugin('generic', 'crossrefplugin');
        $generic->updateSetting($context->getId(), 'enabled', true, 'bool');
        $generic->updateSetting($context->getId(), 'depositorName', 'Public Knowledge Project');
        $generic->updateSetting($context->getId(), 'depositorEmail', 'dbarnes@mailinator.com');
        PluginRegistry::loadCategory('importexport', true, $context->getId());
        $plugin = PluginRegistry::getPlugin('importexport', 'CrossrefExportPlugin');
        $out = ['crossref' => trim((string) @shell_exec('git -C ' . escapeshellarg(dirname(INDEX_FILE_LOCATION) . '/plugins/generic/crossref') . ' rev-parse --short HEAD')), 'states' => []];

        // Work 17: a DOI, its issue a DOI, its first author two Crossref roles and two CRediT roles
        $submission = Repo::submission()->get(17);
        $publication = $submission->getCurrentPublication();
        if (!$publication->getData('doiId')) {
            Repo::publication()->edit($publication, ['doiId' => Repo::doi()->mintDoi($context)]);
        }
        $issue = Repo::issue()->get($publication->getData('issueId'));
        if ($issue && !$issue->getData('doiId')) {
            $issue->setData('doiId', Repo::doi()->mintDoi($context));
            Repo::issue()->dao->update($issue);
        }
        $author = Repo::author()->getCollector()->filterByPublicationIds([$publication->getId()])->getMany()->first();
        $roles = ContributorRole::withContextId($context->getId())
            ->whereIn('contributor_role_identifier', [ContributorRoleIdentifier::AUTHOR->getName(), ContributorRoleIdentifier::TRANSLATOR->getName()])
            ->get();
        Repo::author()->edit($author, [
            'contributorRoles' => $roles,
            'creditRoles' => [
                ['role' => 'https://credit.niso.org/contributor-roles/conceptualization/', 'degree' => 'LEAD'],
                ['role' => 'https://credit.niso.org/contributor-roles/writing-review-editing/', 'degree' => null],
            ],
        ]);
        $ra = Repo::reviewAssignment()->getCollector()->filterBySubmissionIds([10])->getMany()->first(fn ($r) => $r->getDateCompleted());
        Repo::reviewAssignment()->edit($ra, ['considered' => ReviewAssignment::REVIEW_ASSIGNMENT_CONSIDERED, 'dateConsidered' => $ra->getDateCompleted(),
            'isReviewPubliclyVisible' => true, 'reviewMethod' => ReviewAssignment::SUBMISSION_REVIEW_METHOD_OPEN,
            'doiId' => $ra->getData('doiId') ?: Repo::doi()->mintDoi($context)]);

        foreach (['as-installed' => null, 'forced-5.4.0' => 'xml::schema(https://www.crossref.org/schemas/crossref5.4.0.xsd)'] as $state => $outputType) {
            if ($outputType) {
                DB::table('filter_groups')->where('symbolic', 'like', '%=>crossref-xml')->update(['output_type' => $outputType]);
            }
            $s = ['groups' => DB::table('filter_groups')->where('symbolic', 'like', '%=>crossref-xml')->pluck('output_type', 'symbolic')->all(), 'files' => []];
            $s['files']['article'] = $this->build($plugin, $context, [Repo::submission()->get(17)], $plugin->getSubmissionFilter(), "$outDir/$state-article.xml");
            if ($issue) {
                $s['files']['issue'] = $this->build($plugin, $context, [Repo::issue()->get($issue->getId())], $plugin->getIssueFilter(), "$outDir/$state-issue.xml");
            }
            $s['files']['peerReview'] = $this->build($plugin, $context, [Repo::reviewAssignment()->get($ra->getId())], $plugin->getPeerReviewFilter(), "$outDir/$state-review.xml");
            $out['states'][$state] = $s;
        }
        echo json_encode($out, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT), "\n";
    }

    private function build($plugin, $context, array $objects, string $filter, string $file): array
    {
        $warnings = [];
        $case = ['filter' => $filter];
        set_error_handler(function (int $no, string $message, string $f, int $line) use (&$warnings) {
            $warnings[] = $message . ' (' . basename($f) . ':' . $line . ')';
            return true;
        });
        try {
            $errors = [];
            $xml = $plugin->exportXML($objects, $filter, $context, null, $errors);
            file_put_contents($file, (string) $xml);
            $case['bytes'] = strlen((string) $xml);
            preg_match('#<doi_batch\b[^>]*>#', (string) $xml, $m);
            $case['root'] = $m[0] ?? null;
            preg_match('#<contributors>.*?</contributors>#s', (string) $xml, $m);
            $case['contributors'] = isset($m[0]) ? preg_replace('/\s+/', ' ', $m[0]) : null;
            $case['libxmlErrors'] = array_map(fn ($e) => trim($e->message), $errors);
            $case['file'] = $file;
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

$tool = new Pr13021OreDrive(array_merge([$argv[0]], array_slice($argv, 2)));
$tool->execute();
