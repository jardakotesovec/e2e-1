<?php
/**
 * PR review of pkp/medra#76 (medra#77 on stable-3_5_0, #78 on main): what the issue's four cases need beyond
 * ../pkp-lib-14039/drive.php (setup, deposit and read come from there). Run from the app root, on a dataset fleet
 * whose [proxy] points at the stand-in (run.js):
 *   PKP_CONFIG_FILE=<fleet config> PHP_INI_SCAN_DIR=:<stub dir>/php php <this file> <mode> <contextPath> …
 * Modes:
 *   galley <ctx> <submissionId> <url>   a remote galley (a URL, no file) added to the current publication
 *   license <ctx> <submissionId> <url>  the current publication's license URL
 *   creds <ctx> <username> <password>   the mEDRA username and password ('-' for an empty value)
 *   xml <ctx> <submissionId>            the export plugin's exportXML() for the work, with the schema check on, as
 *                                       "Export DOIs" runs it: the errors, the <License> and <Collection> nodes,
 *                                       or the Throwable
 * Prints one JSON document.
 */
define('INDEX_FILE_LOCATION', getcwd() . '/index.php');
require getcwd() . '/lib/pkp/classes/cliTool/CommandLineTool.php';

use APP\core\Application;
use APP\facades\Repo;
use PKP\plugins\PluginRegistry;

class DriveMedra76 extends \PKP\cliTool\CommandLineTool
{
    public function execute(): void
    {
        $args = $this->argv;
        $mode = array_shift($args);
        $context = Application::getContextDAO()->getByPath(array_shift($args));
        PluginRegistry::loadCategory('generic', true, $context->getId());
        PluginRegistry::loadCategory('importexport', true, $context->getId());
        $out = ['mode' => $mode, 'contextId' => $context->getId()];
        $generic = PluginRegistry::getPlugin('generic', 'medraplugin');
        if ($mode === 'galley') {
            [$id, $url] = $args;
            $publication = Repo::submission()->get((int) $id)->getCurrentPublication();
            $galley = Repo::galley()->newDataObject([
                'publicationId' => $publication->getId(),
                'label' => 'Remote',
                'locale' => $publication->getData('locale'),
                'urlRemote' => $url,
                'seq' => 99,
            ]);
            $out['galleyId'] = Repo::galley()->add($galley);
            $out['galleys'] = Repo::galley()->getCollector()->filterByPublicationIds([$publication->getId()])->getMany()
                ->map(fn ($g) => ['id' => $g->getId(), 'label' => $g->getLabel(), 'file' => $g->getData('submissionFileId'), 'urlRemote' => $g->getData('urlRemote')])->values()->all();
        } elseif ($mode === 'license') {
            [$id, $url] = $args;
            $publication = Repo::submission()->get((int) $id)->getCurrentPublication();
            Repo::publication()->edit($publication, ['licenseUrl' => $url]);
            $out['licenseUrl'] = Repo::publication()->get($publication->getId())->getData('licenseUrl');
        } elseif ($mode === 'creds') {
            [$user, $pass] = $args;
            $generic->updateSetting($context->getId(), 'username', $user === '-' ? '' : $user);
            $generic->updateSetting($context->getId(), 'password', $pass === '-' ? '' : $pass);
            $out['username'] = $generic->getSetting($context->getId(), 'username');
            $out['passwordSet'] = !empty($generic->getSetting($context->getId(), 'password'));
        } elseif ($mode === 'xml') {
            $export = PluginRegistry::getPlugin('importexport', 'MedraExportPlugin');
            $submission = Repo::submission()->get((int) $args[0]);
            if (!$submission->getCurrentPublication()->getData('doiId')) {
                Repo::submission()->createDois($submission);
                $submission = Repo::submission()->get((int) $args[0]);
            }
            libxml_clear_errors();
            $errors = [];
            try {
                $xml = $export->exportXML([$submission], $export->getSubmissionFilter(), $context, false, $errors);
                $out['xmlErrors'] = array_values(array_map(fn ($e) => $e instanceof \LibXMLError ? trim($e->message) : (string) $e, $errors ?? []));
                $out['bytes'] = strlen((string) $xml);
                preg_match_all('#<License>.*?</License>|<License/>#s', (string) $xml, $m);
                $out['license'] = $m[0];
                preg_match_all('#<Collection.*?</Collection>#s', (string) $xml, $m);
                $out['collections'] = $m[0];
                $doc = new DOMDocument();
                $out['wellFormed'] = $xml ? @$doc->loadXML($xml) : false;
                $out['licenseText'] = $out['wellFormed'] ? array_map(fn ($n) => $n->textContent, iterator_to_array($doc->getElementsByTagName('License'))) : null;
            } catch (\Throwable $e) {
                $out['threw'] = get_class($e) . ': ' . $e->getMessage() . ' @ ' . basename($e->getFile()) . ':' . $e->getLine();
            }
        }
        echo json_encode($out, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE), "\n";
    }
}

(new DriveMedra76($argv ?? []))->execute();
