<?php
/**
 * PR review of pkp/pkp-lib#14039 (DOI export and deposit and XML validation errors; Crossref, DataCite, mEDRA):
 * the export and the deposit of a work whose XML fails the agency's schema, run in PHP on a dataset fleet (PKP's
 * default test dataset) whose `[proxy]` points at the stand-in (../pkp-lib-13508/crossref-stub.js, with the
 * DataCite and mEDRA schemas in its copy: side.sh), so that libxml gets each schema and every deposit lands in the
 * stand-in's log instead of reaching an agency. Run from the app root with the fleet's config and the stand-in's CA:
 *   PKP_CONFIG_FILE=<fleet config> PHP_INI_SCAN_DIR=:<stub dir>/php php <this file> <mode> <contextPath> …
 * Modes:
 *   setup <ctx> <agency plugin>            the agency enabled with made-up credentials (every required setting),
 *                                          chosen as the Registration Agency; DOIs on for publications, prefix
 *                                          10.1234; prints the published submissions
 *   break <ctx> <submissionId> <how>       how = given: the first author of the current publication loses the
 *                                          given name (by SQL; the form refuses it), all locales;
 *                                          how = names: the given and the family name;
 *                                          how = title: the publication's title and subtitle, all locales;
 *                                          how = cite: two references (raw and parsed)
 *   export <ctx> <submissionId>…           the agency's exportSubmissions() for the works together, as the DOIs page's
 *                                          "Export DOIs": the xmlErrors and the API's 400 message built from them
 *   deposit <ctx> <submissionId>…          per work, in this one process, as a queue worker runs them one after the
 *                                          other: DOIs created when missing, marked "Submitted", then the
 *                                          DepositSubmission job handled; then each work's DOI status and messages
 *   read <ctx> <submissionId>…             each work's DOI status and the agency's doi_settings
 *   --blank-publisher[=<id>,…]             (export, deposit; DataCite) the files of the works named (all without a
 *                                          list) get an empty <publisher> through the filter's hook, which DataCite's
 *                                          schema refuses
 * Prints one JSON document.
 */
define('INDEX_FILE_LOCATION', getcwd() . '/index.php');
require getcwd() . '/lib/pkp/classes/cliTool/CommandLineTool.php';

use APP\core\Application;
use APP\facades\Repo;
use Illuminate\Support\Facades\DB;
use PKP\jobs\doi\DepositSubmission;
use PKP\db\DAORegistry;
use PKP\plugins\PluginRegistry;

class Drive14039 extends \PKP\cliTool\CommandLineTool
{
    public function execute(): void
    {
        // --blank-publisher[=<id>,…]: the DataCite file of the works named (every work without a list) gets an empty
        // <publisher>, which DataCite's schema requires to be non-empty, through the filter's own hook
        // (Filter::execute() calls `datacitexmlfilter::execute` with the document before the schema check, as a
        // plugin could). No stored value makes the file invalid: the filter falls back past every empty one.
        $blank = null;
        $args = [];
        foreach ($this->argv as $a) {
            if (str_starts_with($a, '--blank-publisher')) {
                $blank = str_contains($a, '=') ? array_map('intval', explode(',', substr($a, strpos($a, '=') + 1))) : true;
            } else {
                $args[] = $a;
            }
        }
        $mode = array_shift($args);
        $path = array_shift($args);
        $context = Application::getContextDAO()->getByPath($path);
        PluginRegistry::loadCategory('generic', true, $context->getId());
        PluginRegistry::loadCategory('importexport', true, $context->getId());
        $out = ['mode' => $mode, 'app' => Application::get()->getName(), 'contextId' => $context->getId()];
        $out['blankPublisher'] = $blank;
        if ($blank) {
            $dois = $blank === true ? null : array_filter(array_map(fn ($id) => Repo::submission()->get($id)?->getCurrentPublication()->getDoi(), $blank));
            \PKP\plugins\Hook::add('datacitexmlfilter::execute', function ($hookName, $hookArgs) use ($dois, &$out) {
                $doc = $hookArgs[0];
                if (!$doc instanceof \DOMDocument) {
                    return false;
                }
                $identifier = trim((string) $doc->getElementsByTagName('identifier')->item(0)?->textContent);
                if ($dois === null || in_array($identifier, $dois)) {
                    foreach ($doc->getElementsByTagName('publisher') as $node) {
                        if ($node->parentNode === $doc->documentElement) {
                            $node->textContent = '';
                            $out['publisherBlanked'][] = $identifier;
                        }
                    }
                }
                return false;
            });
        }
        $schema = fn () => class_exists(\APP\core\Services::class) && method_exists(\APP\core\Services::class, 'get') ? \APP\core\Services::get('schema') : app()->get('schema');
        // A plugin enabled for the journal alone (mEDRA here) adds its DOI fields (<agency>_failedMsg …) when it is
        // loaded above, after the command-line bootstrap cached the DOI schema: reload it, or Repo::doi()->edit()
        // drops them, as a web request would not
        $agencyNow = $context->getConfiguredDoiAgency();
        if ($agencyNow && !isset($schema()->get(\PKP\services\PKPSchemaService::SCHEMA_DOI, true)->properties->{$agencyNow->getName() . '_failedMsg'})
            && ($init = method_exists($agencyNow, 'pluginInitialization') ? 'pluginInitialization' : (method_exists($agencyNow, '_pluginInitialization') ? '_pluginInitialization' : null))) {
            // registered by the bootstrap with no context, the plugin never set its hooks up (mEDRA, and DataCite on
            // `ore`: enabled for the journal alone); a web request, where the deposit jobs run, registers it with the
            // journal
            (new ReflectionMethod($agencyNow, $init))->invoke($agencyNow);
            $out['initialised'] = $agencyNow->getName();
        }
        $schema()->get(\PKP\services\PKPSchemaService::SCHEMA_DOI, true);

        if ($mode === 'setup') {
            $name = array_shift($args);
            $plugin = PluginRegistry::getPlugin('generic', $name);
            if (!$plugin) {
                throw new Exception("no generic plugin {$name}");
            }
            $plugin->updateSetting($context->getId(), 'enabled', true);
            $required = $schema()->getRequiredProps($plugin->getSettingsObject()::class);
            $values = ['depositorEmail' => 'dep.depositor@mail.test', 'fromEmail' => 'from.sender@mail.test', 'publicationCountry' => 'IT', 'exportIssuesAs' => 1, 'testMode' => false];
            foreach ($required as $prop) {
                $plugin->updateSetting($context->getId(), $prop, $values[$prop] ?? 'e2e-' . $prop);
            }
            foreach (['username' => 'E2E.USER', 'password' => 'e2e-pass', 'testMode' => false] as $prop => $value) {
                $plugin->updateSetting($context->getId(), $prop, $value);
            }
            foreach (['enableDois' => true, 'doiPrefix' => '10.1234', 'enabledDoiTypes' => ['publication'], 'registrationAgency' => $name] as $k => $v) {
                $context->setData($k, $v);
            }
            Application::getContextDAO()->updateObject($context);
            $out['required'] = $required;
            $out['agencyNow'] = Application::getContextDAO()->getById($context->getId())->getData('registrationAgency');
            $out['published'] = Repo::submission()->getCollector()->filterByContextIds([$context->getId()])
                ->filterByStatus([\PKP\submission\PKPSubmission::STATUS_PUBLISHED])->getIds()->sort()->values()->all();
        } elseif ($mode === 'break') {
            [$id, $how] = $args;
            $publication = Repo::submission()->get((int) $id)->getCurrentPublication();
            $author = DB::table('authors')->where('publication_id', $publication->getId())->orderBy('seq')->orderBy('author_id')->first();
            if ($how === 'cite') {
                // references (the mEDRA file's CitationList): two unstructured ones on the current publication
                $raw = "Smith, J. (2020). A first reference. Journal of Tests, 1(2), 3-4.\nDoe, A. (2021). A second reference. Testing Quarterly, 5, 6-7.";
                if (class_exists(\PKP\citation\Repository::class) && method_exists(\PKP\citation\Repository::class, 'importCitations')) {
                    Repo::citation()->importCitations($publication, $raw);
                } else {
                    DAORegistry::getDAO('CitationDAO')->importCitations($publication->getId(), $raw);
                }
                Repo::publication()->edit(Repo::publication()->get($publication->getId()), ['citationsRaw' => $raw]);
                $out['citations'] = DB::table('citations')->where('publication_id', $publication->getId())->count();
                echo json_encode($out, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE), "\n";
                return;
            }
            if ($how === 'title') {
                // DataCite: <title> takes no empty value
                $out['before'] = DB::table('publication_settings')->where('publication_id', $publication->getId())->whereIn('setting_name', ['title', 'subtitle'])->get()->all();
                DB::table('publication_settings')->where('publication_id', $publication->getId())->whereIn('setting_name', ['title', 'subtitle'])->update(['setting_value' => '']);
                echo json_encode($out, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE), "\n";
                return;
            }
            $names = $how === 'names' ? ['givenName', 'familyName'] : ['givenName'];
            $out['authorId'] = $author->author_id;
            $out['before'] = DB::table('author_settings')->where('author_id', $author->author_id)->whereIn('setting_name', ['givenName', 'familyName'])->get()->all();
            DB::table('author_settings')->where('author_id', $author->author_id)->whereIn('setting_name', $names)->update(['setting_value' => '']);
        } elseif ($mode === 'export') {
            $agency = $context->getConfiguredDoiAgency();
            $subs = array_map(fn ($id) => Repo::submission()->get((int) $id), $args);
            foreach ($subs as $s) {
                $this->ensureDois($s, $out);
            }
            $subs = array_map(fn ($id) => Repo::submission()->get((int) $id), $args);
            $data = $agency->exportSubmissions($subs, $context);
            $errors = $data['xmlErrors'] ?? [];
            $out['agency'] = $agency->getName();
            $out['temporaryFileId'] = $data['temporaryFileId'] ?? null;
            $out['xmlErrors'] = array_map(fn ($e) => $e instanceof \LibXMLError ? ['code' => $e->code, 'level' => $e->level, 'message' => trim($e->message)] : (string) $e, $errors);
            $controllerClass = class_exists(\APP\API\v1\dois\DoiController::class) ? \APP\API\v1\dois\DoiController::class : \PKP\API\v1\dois\PKPDoiController::class;
            if (!empty($errors)) {
                if (method_exists($controllerClass, 'getXmlExportFailedMessage')) {
                    $controller = (new ReflectionClass($controllerClass))->newInstanceWithoutConstructor();
                    $m = new ReflectionMethod($controllerClass, 'getXmlExportFailedMessage');
                    $out['apiError'] = $m->invoke($controller, $errors);
                } else {
                    $out['apiError'] = __('api.dois.400.xmlExportFailed') . ' (no getXmlExportFailedMessage(): the bare sentence)';
                }
            }
        } elseif ($mode === 'deposit') {
            $agency = $context->getConfiguredDoiAgency();
            $out['agency'] = $agency->getName();
            foreach ($args as $id) {
                $s = Repo::submission()->get((int) $id);
                $this->ensureDois($s, $out);
                Repo::doi()->markSubmitted(Repo::doi()->getDoisForSubmission((int) $id));
                try {
                    (new DepositSubmission((int) $id, $context, $agency))->handle();
                    $out['handled'][$id] = true;
                } catch (\Throwable $e) {
                    $out['handled'][$id] = get_class($e) . ': ' . substr($e->getMessage(), 0, 400);
                }
            }
        }
        if (in_array($mode, ['deposit', 'read'])) {
            foreach ($args as $id) {
                $doiIds = Repo::doi()->getDoisForSubmission((int) $id);
                $out['dois'][$id] = DB::table('dois')->whereIn('doi_id', $doiIds)->get(['doi_id', 'doi', 'status'])->all();
                $out['doiSettings'][$id] = DB::table('doi_settings')->whereIn('doi_id', $doiIds)->orderBy('doi_id')->orderBy('setting_name')->get(['doi_id', 'setting_name', 'setting_value'])->all();
            }
            $out['failedJobs'] = DB::table('failed_jobs')->count();
        }
        echo json_encode($out, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE), "\n";
    }

    private function ensureDois($submission, array &$out): void
    {
        if (!$submission->getCurrentPublication()->getData('doiId')) {
            $out['createDois'][$submission->getId()] = Repo::submission()->createDois($submission);
        }
    }
}

(new Drive14039($argv ?? []))->execute();
