<?php
// Kept check of the regression read of pkp/crossref-ojs#111 / crossref-ops#84 on `main`: chooses the DOI registration
// agency of a context (crossrefplugin or dataciteplugin), enabling the agency's generic plugin, for export.js. Run after
// drive.php (DOIs on, Crossref's depositor set). A dataset fleet only; reset after.
// Usage: PKP_CONFIG_FILE=<the fleet's config> php agency.php <app root> <contextPath> <crossrefplugin|dataciteplugin>
$root = realpath($argv[1]);
define('INDEX_FILE_LOCATION', $root . '/index.php');
chdir($root);
require $root . '/lib/pkp/classes/cliTool/CommandLineTool.php';

use APP\core\Application;
use PKP\plugins\PluginRegistry;

class CrossrefOjs111Agency extends \PKP\cliTool\CommandLineTool
{
    public function execute()
    {
        [$path, $agency] = $this->argv;
        $contextDao = Application::getContextDAO();
        $context = $contextDao->getByPath($path);
        PluginRegistry::loadCategory('generic', true, $context->getId());
        $plugin = PluginRegistry::getPlugin('generic', $agency);
        $plugin->updateSetting($context->getId(), 'enabled', true, 'bool');
        $context->setData('registrationAgency', $agency);
        $contextDao->updateObject($context);
        echo json_encode(['agency' => $contextDao->getById($context->getId())->getData('registrationAgency'),
            'configured' => $plugin->isPluginConfigured($contextDao->getById($context->getId()))]), "\n";
    }
}

$tool = new CrossrefOjs111Agency(array_merge([$argv[0]], array_slice($argv, 2)));
$tool->execute();
