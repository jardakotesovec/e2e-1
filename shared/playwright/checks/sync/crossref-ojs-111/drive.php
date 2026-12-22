<?php
// Kept check of the regression read of pkp/crossref-ojs#111 and pkp/crossref-ops#84 (pkp/pkp-lib#13021, Crossref schema
// 5.5.0) on `main`, OJS and OPS. The `main` variant of checks/sync/ore/pkp-lib-13021/drive.php: it builds, with the
// plugin's own exportXML(), the Crossref file of every published work of the dataset (OJS: articles, their issues and
// every completed review; OPS: preprints), plus one work given every contributor variant main's pkp-lib allows, for each
// state of the stored filter groups' output_type (5.4.0, as the dataset and every existing site hold them, then 5.5.0).
// exportXML() is called with $noValidation = true so that the same script builds the files at the old crossref commit
// too (its check would fetch the 5.4.0 XSD through the dead proxy); the files are judged afterwards by validate.py.
// Writes to the database (a dataset fleet, reset after): DOIs on (prefix 10.1234; OJS publication, issue, peerReview;
// OPS publication), Crossref chosen with a depositor, DOIs minted, completed reviews made open and public, the missing
// contributor roles created in the context, seven contributors (emails rr1214a-*@example.org) added to the variant
// work, and the filter groups' output_type (left at 5.4.0 at the end, as loaded).
// Usage: PKP_CONFIG_FILE=<the fleet's config> php drive.php <app root> <contextPath> <outDir> <label>
//   e.g. PKP_CONFIG_FILE=checkouts/ojs/config.test.ds1.inc.php php drive.php checkouts/ojs publicknowledge \
//        .reports/sync/rr1214a/files/ojs after
$root = realpath($argv[1]);
define('INDEX_FILE_LOCATION', $root . '/index.php');
chdir($root);
require $root . '/lib/pkp/classes/cliTool/CommandLineTool.php';

use APP\core\Application;
use APP\facades\Repo;
use Illuminate\Support\Facades\DB;
use PKP\author\contributorRole\ContributorRole;
use PKP\author\contributorRole\ContributorRoleIdentifier;
use PKP\author\contributorRole\ContributorType;
use PKP\plugins\PluginRegistry;
use PKP\submission\reviewAssignment\ReviewAssignment;

class CrossrefOjs111Drive extends \PKP\cliTool\CommandLineTool
{
    private const CREDIT = 'https://credit.niso.org/contributor-roles/';

    public function execute()
    {
        [$path, $outDir, $label] = $this->argv;
        $isOjs = Application::get()->getName() === 'ojs2';
        @mkdir($outDir, 0777, true);
        $contextDao = Application::getContextDAO();
        $context = $contextDao->getByPath($path);
        $context->setData('enableDois', true);
        $context->setData('doiPrefix', '10.1234');
        $context->setData('enabledDoiTypes', $isOjs ? ['publication', 'issue', 'peerReview'] : ['publication']);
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
        $out = ['app' => Application::get()->getName(), 'label' => $label,
            'crossref' => trim((string) @shell_exec('git -C ' . escapeshellarg(dirname(INDEX_FILE_LOCATION) . '/plugins/generic/crossref') . ' rev-parse --short HEAD')),
            'states' => []];

        // Every published work: a DOI on its current publication (and its issue on OJS)
        $submissions = Repo::submission()->getCollector()->filterByContextIds([$context->getId()])
            ->filterByStatus([\PKP\submission\PKPSubmission::STATUS_PUBLISHED])->getMany()->values()->all();
        $issueIds = [];
        foreach ($submissions as $submission) {
            $publication = $submission->getCurrentPublication();
            if (!$publication->getData('doiId')) {
                Repo::publication()->edit($publication, ['doiId' => Repo::doi()->mintDoi($context)]);
            }
            if ($isOjs && ($issueId = $publication->getData('issueId'))) {
                $issue = Repo::issue()->get($issueId);
                if ($issue && !$issue->getData('doiId')) {
                    $issue->setData('doiId', Repo::doi()->mintDoi($context));
                    Repo::issue()->dao->update($issue);
                }
                $issueIds[$issueId] = true;
            }
        }
        $out['works'] = array_map(fn ($s) => $s->getId(), $submissions);

        // Every completed review on OJS: open, public, considered, a DOI
        $reviewIds = [];
        if ($isOjs) {
            foreach (Repo::reviewAssignment()->getCollector()->filterByContextIds([$context->getId()])->getMany() as $ra) {
                if (!$ra->getDateCompleted()) {
                    continue;
                }
                Repo::reviewAssignment()->edit($ra, ['considered' => ReviewAssignment::REVIEW_ASSIGNMENT_CONSIDERED,
                    'dateConsidered' => $ra->getDateConsidered() ?: $ra->getDateCompleted(),
                    'isReviewPubliclyVisible' => true, 'reviewMethod' => ReviewAssignment::SUBMISSION_REVIEW_METHOD_OPEN,
                    'doiId' => $ra->getData('doiId') ?: Repo::doi()->mintDoi($context)]);
                $reviewIds[] = $ra->getId();
            }
        }

        // The variant work: the first published one; seven contributors added once
        $variantWork = $submissions[$isOjs ? count($submissions) - 1 : 0];
        $out['variantWork'] = $variantWork->getId();
        $out['variants'] = $this->addVariants($context, $variantWork->getCurrentPublication());

        foreach (['db-5.4.0' => '5.4.0', 'db-5.5.0' => '5.5.0'] as $state => $v) {
            DB::table('filter_groups')->where('symbolic', 'like', '%=>crossref-xml')
                ->update(['output_type' => "xml::schema(https://www.crossref.org/schemas/crossref{$v}.xsd)"]);
            $s = ['groups' => DB::table('filter_groups')->where('symbolic', 'like', '%=>crossref-xml')->pluck('output_type', 'symbolic')->all(), 'files' => []];
            foreach ($submissions as $submission) {
                $s['files']['work-' . $submission->getId()] = $this->build($plugin, $context, [Repo::submission()->get($submission->getId())],
                    $plugin->getSubmissionFilter(), "$outDir/$label-$state-work-{$submission->getId()}.xml",
                    $submission->getId() === $variantWork->getId());
            }
            foreach (array_keys($issueIds) as $issueId) {
                $s['files']['issue-' . $issueId] = $this->build($plugin, $context, [Repo::issue()->get($issueId)],
                    $plugin->getIssueFilter(), "$outDir/$label-$state-issue-$issueId.xml");
            }
            foreach ($reviewIds as $raId) {
                $s['files']['review-' . $raId] = $this->build($plugin, $context, [Repo::reviewAssignment()->get($raId)],
                    $plugin->getPeerReviewFilter(), "$outDir/$label-$state-review-$raId.xml");
            }
            $out['states'][$state] = $s;
        }
        // Leave the groups as the dataset loaded them
        DB::table('filter_groups')->where('symbolic', 'like', '%=>crossref-xml')
            ->update(['output_type' => 'xml::schema(https://www.crossref.org/schemas/crossref5.4.0.xsd)']);
        echo json_encode($out, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT), "\n";
    }

    /** Seven contributors on the variant work's current publication, each a case of S3 */
    private function addVariants($context, $publication): array
    {
        // Every contributor role identifier in the context (the dataset holds AUTHOR and TRANSLATOR)
        $have = ContributorRole::withContextId($context->getId())->pluck('contributor_role_identifier')->all();
        foreach (ContributorRoleIdentifier::getRoles() as $identifier) {
            if (!in_array($identifier, $have)) {
                ContributorRole::add(['context_id' => $context->getId(), 'contributor_role_identifier' => $identifier,
                    'name' => ['en' => ucwords(strtolower(str_replace('_', ' ', $identifier)))]]);
            }
        }
        $role = fn (array $ids) => ContributorRole::withContextId($context->getId())->whereIn('contributor_role_identifier', $ids)->get();
        $credit = fn (array $slugs) => array_map(fn ($s) => ['role' => self::CREDIT . $s . '/', 'degree' => $s === 'conceptualization' ? 'LEAD' : null], $slugs);
        $allCredit = ['conceptualization', 'data-curation', 'formal-analysis', 'funding-acquisition', 'investigation', 'methodology',
            'project-administration', 'resources', 'software', 'supervision', 'validation', 'visualization', 'writing-original-draft',
            'writing-review-editing'];
        $person = ContributorType::PERSON->getName();
        $cases = [
            'a' => ['type' => $person, 'roles' => ['AUTHOR', 'TRANSLATOR'], 'credit' => ['conceptualization', 'writing-review-editing'], 'orcid' => 'https://orcid.org/0000-0002-1825-0097'],
            'b' => ['type' => $person, 'roles' => ['TRANSLATOR'], 'credit' => []],
            'c' => ['type' => $person, 'roles' => ['OTHER'], 'credit' => []],
            'd' => ['type' => $person, 'roles' => ContributorRoleIdentifier::getRoles(), 'credit' => $allCredit, 'orcid' => 'https://orcid.org/0000-0001-5109-3700'],
            'e' => ['type' => ContributorType::ORGANIZATION->getName(), 'roles' => ['TRANSLATOR'], 'credit' => []],
            'f' => ['type' => ContributorType::ORGANIZATION->getName(), 'roles' => ['OTHER', 'AUTHOR'], 'credit' => []],
            'g' => ['type' => ContributorType::ANONYMOUS->getName(), 'roles' => ['EDITOR'], 'credit' => ['software']],
        ];
        $existing = Repo::author()->getCollector()->filterByPublicationIds([$publication->getId()])->getMany();
        $seq = $existing->count();
        $made = [];
        foreach ($cases as $k => $c) {
            $email = "rr1214a-$k@example.org";
            if ($existing->first(fn ($a) => $a->getEmail() === $email)) {
                $made[$k] = 'exists';
                continue;
            }
            $data = ['publicationId' => $publication->getId(), 'contributorType' => $c['type'], 'email' => $email,
                'country' => 'CA', 'seq' => $seq++, 'includeInBrowse' => true,
                'contributorRoles' => $role($c['roles'])->all(), 'creditRoles' => $credit($c['credit'])];
            if ($c['type'] === $person) {
                $data['givenName'] = ['en' => "Given$k", 'fr_CA' => "Prénom$k"];
                $data['familyName'] = ['en' => "Family$k", 'fr_CA' => "Nom$k"];
                if (isset($c['orcid'])) {
                    $data['orcid'] = $c['orcid'];
                }
            } elseif ($c['type'] === ContributorType::ORGANIZATION->getName()) {
                $data['organizationName'] = ['en' => "Organization $k", 'fr_CA' => "Organisation $k"];
            }
            $author = Repo::author()->newDataObject($data);
            $id = Repo::author()->add($author);
            $back = Repo::author()->get($id);
            $made[$k] = ['id' => $id, 'roles' => $back->getContributorRoleIdentifiers(),
                'credit' => collect($back->getCreditRoles())->map(fn ($r) => $r['role'] . ($r['degree'] ? " ({$r['degree']})" : ''))->values()->all()];
        }
        return $made;
    }

    private function build($plugin, $context, array $objects, string $filter, string $file, bool $withContributors = false): array
    {
        $warnings = [];
        $case = [];
        set_error_handler(function (int $no, string $message, string $f, int $line) use (&$warnings) {
            $warnings[] = $message . ' (' . basename($f) . ':' . $line . ')';
            return true;
        });
        try {
            $errors = [];
            $xml = (string) $plugin->exportXML($objects, $filter, $context, true, $errors);
            file_put_contents($file, $xml);
            $case['bytes'] = strlen($xml);
            preg_match('#<doi_batch\b[^>]*>#', $xml, $m);
            $case['root'] = $m[0] ?? null;
            if ($withContributors) {
                preg_match_all('#<contributors>.*?</contributors>#s', $xml, $m);
                $case['contributors'] = array_map(fn ($c) => preg_replace('/\s+/', ' ', $c), $m[0]);
            }
            $case['libxmlErrors'] = array_map(fn ($e) => trim($e->message), $errors ?: []);
            $case['file'] = basename($file);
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

$tool = new CrossrefOjs111Drive(array_merge([$argv[0]], array_slice($argv, 2)));
$tool->execute();
