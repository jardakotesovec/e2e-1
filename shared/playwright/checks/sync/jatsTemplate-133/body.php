<?php
// Kept check of the PR review of pkp/pkp-lib#14019 (pkp/jatsTemplate#133 with ojs#6291 on `main`, #132 with
// ojs#6275 on `stable-3_5_0`): what the JATS Template plugin builds as an article's <body> from a galley's file.
// Needs a submission with a galley of the case's type (walk.js of the issue check adds an "HTML" galley to
// submission 5 and, with WALK=nb, a "TXT" galley to submission 9). For each case the galley's stored file is
// swapped for the case, ArticleBody::create() runs, and the stored file is put back. Writes nothing to the database.
// Usage: PKP_CONFIG_FILE=<the fleet's config> php body.php <app root> <submission id> <out dir> <case file>…
// Prints one JSON line per case: the body as built and the PHP warnings raised; <out dir>/<case>.xml holds the
// body in a minimal article, for validate-dtd.php of checks/sync/jatsTemplate-123.
$root = $argv[1];
define('INDEX_FILE_LOCATION', $root . '/index.php');
chdir($root);
require $root . '/lib/pkp/classes/cliTool/CommandLineTool.php';

use APP\facades\Repo;
use APP\plugins\generic\jatsTemplate\classes\ArticleBody;
use PKP\config\Config;

class Pr14019Body extends \PKP\cliTool\CommandLineTool
{
    public function execute()
    {
        [$submissionId, $outDir] = $this->argv;
        $cases = array_slice($this->argv, 2);
        @mkdir($outDir, 0777, true);
        $fileService = app()->get('file');
        foreach ($cases as $case) {
            $mime = str_ends_with($case, '.txt') ? 'text/plain' : 'text/html';
            $submission = Repo::submission()->get((int) $submissionId);
            $publication = $submission->getCurrentPublication();
            $target = null;
            foreach ($publication->getData('galleys') as $galley) {
                $file = $galley->getData('submissionFileId') ? Repo::submissionFile()->get((int) $galley->getData('submissionFileId')) : null;
                if ($file && $file->getData('mimetype') === $mime) {
                    $target = Config::getVar('files', 'files_dir') . '/' . $fileService->get($file->getData('fileId'))->path;
                    break;
                }
            }
            $row = ['case' => basename($case)];
            if (!$target) {
                $row['error'] = "no $mime galley on submission $submissionId";
                echo json_encode($row), "\n";
                continue;
            }
            $original = file_get_contents($target);
            $warnings = [];
            set_error_handler(function ($no, $msg) use (&$warnings) {
                $warnings[] = substr(preg_replace('/\s+/', ' ', $msg), 0, 200);
                return true;
            });
            try {
                file_put_contents($target, file_get_contents($case));
                $body = new ArticleBody();
                $node = $body->create($submission);
                $row['body'] = $node ? $body->saveXML($node) : null;
                // The whole generated XML needs a web request (ArticleFront's links): the body goes into a minimal
                // article instead, which is valid JATS with a one-paragraph body (control.xml)
                $xml = '<article article-type="research-article"><front><journal-meta><journal-id>j</journal-id><issn>0000-0000</issn></journal-meta><article-meta><title-group><article-title>t</article-title></title-group></article-meta></front>'
                    . ($row['body'] ?? '') . '</article>';
                $out = $outDir . '/' . pathinfo($case, PATHINFO_FILENAME) . '.xml';
                file_put_contents($out, $xml);
                $row['xml'] = $out;
            } catch (\Throwable $e) {
                $cause = $e->getPrevious() ?? $e;
                $row['error'] = get_class($cause) . ': ' . substr($cause->getMessage(), 0, 200) . ' @ ' . basename($cause->getFile()) . ':' . $cause->getLine();
            } finally {
                file_put_contents($target, $original);
                restore_error_handler();
            }
            $row['warnings'] = $warnings;
            echo json_encode($row, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE), "\n";
        }
    }
}
(new Pr14019Body(array_merge([$argv[0]], array_slice($argv, 2))))->execute();
