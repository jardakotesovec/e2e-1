<?php
// Kept check of the PR review of pkp/pkp-lib#14019: the <body> ArticleBody::create() builds for a submission
// whose galleys give no text (the dataset's submission 17, one "PDF" galley; the test installs have no
// index[application/pdf] helper, so SearchFileParser opens nothing). Writes nothing.
// Usage: PKP_CONFIG_FILE=<the fleet's config> php pdf-only.php <app root> <submission id>
$root = $argv[1];
define('INDEX_FILE_LOCATION', $root . '/index.php');
chdir($root);
require $root . '/lib/pkp/classes/cliTool/CommandLineTool.php';

class Pr14019PdfOnly extends \PKP\cliTool\CommandLineTool
{
    public function execute()
    {
        $submission = \APP\facades\Repo::submission()->get((int) $this->argv[0]);
        $galleys = $submission->getCurrentPublication()->getData('galleys')->map(fn ($g) => $g->getLocalizedData('label'))->values()->all();
        $body = new \APP\plugins\generic\jatsTemplate\classes\ArticleBody();
        $node = $body->create($submission);
        echo json_encode(['galleys' => $galleys, 'body' => $node ? $body->saveXML($node) : null]), "\n";
    }
}
(new Pr14019PdfOnly(array_merge([$argv[0]], array_slice($argv, 2))))->execute();
