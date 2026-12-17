<?php
// Kept check of the PR review of pkp/pkp-lib#14051 (pkp-lib#14053 on `main`, #14054 on `ore`): what a reference
// stores as its DOI when the publication's references are saved as the References form saves them
// (Repo::publication()->edit() with citationsRaw; metadata lookup off, so ExtractPidsHelper runs in the request).
// Writes to the database: the journal's lookup setting and one publication's references. Reset the fleet after.
// Usage: PKP_CONFIG_FILE=<the fleet's config> php drive.php <app root> <contextPath> <cases.json>
// cases.json: a JSON list of reference strings. Prints one JSON line per case: the stored DOI and URL, or the error.
$root = $argv[1];
define('INDEX_FILE_LOCATION', $root . '/index.php');
chdir($root);
require $root . '/lib/pkp/classes/cliTool/CommandLineTool.php';

use APP\core\Application;
use APP\facades\Repo;

class Pr14051Drive extends \PKP\cliTool\CommandLineTool
{
    public function execute()
    {
        [$path, $casesFile] = $this->argv;
        $contextDao = Application::getContextDAO();
        $context = $contextDao->getByPath($path);
        $context->setData('citationsMetadataLookup', false);
        $contextDao->updateObject($context);
        $submission = Repo::submission()->getCollector()->filterByContextIds([$context->getId()])->getMany()->first();
        $publication = $submission->getCurrentPublication();
        foreach (json_decode(file_get_contents($casesFile), true) as $raw) {
            $row = ['raw' => $raw];
            try {
                Repo::publication()->edit(Repo::publication()->get($publication->getId()), ['citationsRaw' => $raw]);
                $c = Repo::citation()->getByPublicationIds([$publication->getId()])->first();
                $row += ['doi' => $c?->getData('doi'), 'url' => $c?->getData('url')];
            } catch (\Throwable $e) {
                $row['error'] = get_class($e) . ': ' . substr($e->getMessage(), 0, 160);
            }
            echo json_encode($row, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE), "\n";
        }
    }
}
(new Pr14051Drive(array_merge([$argv[0]], array_slice($argv, 2))))->execute();
