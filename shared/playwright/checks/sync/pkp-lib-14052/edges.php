<?php
// PR review of pkp/pkp-lib#14052: edge inputs through the Crossref plugin's own appendFaceMarkup() (titles, the
// statement) and, on `main`/`ore`, appendJatsContent() (the abstract), into a document with formatOutput on, as the
// export writes it. Prints one line per input: the element as written. Writes nothing.
// Usage: PKP_CONFIG_FILE=<config> php edges.php <app root> <contextPath>
$root = $argv[1];
define('INDEX_FILE_LOCATION', $root . '/index.php');
chdir($root);
require $root . '/lib/pkp/classes/cliTool/CommandLineTool.php';

use APP\core\Application;
use PKP\plugins\PluginRegistry;

class Pr14052Edges extends \PKP\cliTool\CommandLineTool
{
    public function execute()
    {
        $context = Application::getContextDAO()->getByPath($this->argv[0]);
        PluginRegistry::loadCategory('importexport', true, $context->getId());
        $plugin = PluginRegistry::getPlugin('importexport', 'CrossrefExportPlugin');
        // The filter the export uses, built as the plugin's unit tests build it (no constructor), with a real deployment
        $class = str_starts_with(Application::get()->getName(), 'ojs')
            ? \APP\plugins\generic\crossref\filter\IssueCrossrefXmlFilter::class
            : \APP\plugins\generic\crossref\filter\PreprintCrossrefXmlFilter::class;
        $filter = (new ReflectionClass($class))->newInstanceWithoutConstructor();
        $filter->setDeployment(new \APP\plugins\generic\crossref\CrossrefExportDeployment($context, $plugin));
        $ns = $filter->getDeployment()->getNamespace();
        $titles = [
            ' &nbsp;<em> spaced </em>&nbsp; <strong></strong>', '<em>x <i>y</i> z</em>', '<i>a</i><em>b</em>',
            '<b></b><i>x</i>', '<span style="color:red"><i>styled</i></span>', '<i>one</i><br><b>two</b>',
            'plain', '<i>end</i> text', "<i>tab\tnew\nline</i>", '<sup>1</sup><sub>2</sub>',
        ];
        foreach ($titles as $html) {
            $doc = new DOMDocument('1.0', 'utf-8');
            $doc->formatOutput = true;
            $doc->appendChild($root = $doc->createElementNS($ns, 'titles'));
            $root->appendChild($node = $doc->createElementNS($ns, 'title'));
            $filter->appendFaceMarkup($doc, $node, $html);
            echo 'title ', json_encode($html), ' => ', json_encode($doc->saveXML($root)), "\n";
        }
        if (method_exists($filter, 'appendJatsContent')) {
            $abstracts = [
                '<p><em>x <i>y</i> z</em></p>', '<p><strong>bold<br>still bold</strong> plain</p>',
                '<ul><li><em>two</em></li><li>three <b>3</b></li></ul>', '<p><i>a</i></p><p><b>b</b></p>',
                '<blockquote><p><em>Quoted</em></p></blockquote>', '<p>&nbsp;<em>pad</em>&nbsp;</p>',
            ];
            foreach ($abstracts as $html) {
                $doc = new DOMDocument('1.0', 'utf-8');
                $doc->formatOutput = true;
                $doc->appendChild($node = $doc->createElementNS($filter->getDeployment()->getJATSNamespace(), 'jats:abstract'));
                $filter->appendJatsContent($doc, $node, $html);
                echo 'abstract ', json_encode($html), ' => ', json_encode($doc->saveXML($node)), "\n";
            }
        }
    }
}
$tool = new Pr14052Edges(array_merge([$argv[0]], array_slice($argv, 2)));
$tool->execute();
