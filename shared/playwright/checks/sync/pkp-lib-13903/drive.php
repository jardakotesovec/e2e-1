<?php
/**
 * PR review of pkp/pkp-lib#13903 (OJS OAIDAO from/until; written by the regression read rr13903m, 2026-12-16):
 * a database-only check on the `sync` fleet's OJS database (any OJS install on PostgreSQL). Everything happens in one transaction that is rolled back: a scratch journal
 * (path rr13903m…, OAI on) with one published article in no issue; then the app's own
 * OAIDAO::getRecordsRecordSetQuery() asked with the epochs OAI::extractDateParams() would make.
 *   cd checkouts/ojs && PKP_CONFIG_FILE=$PWD/config.test.inc.php php <this> <tz> <mode> [base]
 * tz:    PHP default zone set as PKPApplication::initializeTimeZone() does (DB session offset too)
 * mode:  s1  the column widened to timestamp(6), last_modified = <now>.5 (as NOW() leaves it)
 *        s2  last_modified = Core::getCurrentDate() (the way the app writes it)
 * file=<path>: load that copy of classes/oai/ojs/OAIDAO.php instead of the checkout's (the base's file,
 *        `git show 2fa13d285b:classes/oai/ojs/OAIDAO.php`, or the head with fix.diff applied)
 * Prints one JSON document.
 */
$useFile = null;
foreach ($argv as $a) {
    if (str_starts_with($a, 'file=')) {
        $useFile = substr($a, 5);
    }
}
$argv = array_values(array_filter($argv, fn ($a) => !str_starts_with($a, 'file=')));
define('INDEX_FILE_LOCATION', getcwd() . '/index.php');
require getcwd() . '/lib/pkp/classes/cliTool/CommandLineTool.php';

use Illuminate\Support\Facades\DB;
use PKP\core\Core;
use PKP\oai\OAIUtils;

class Drive13903 extends \PKP\cliTool\CommandLineTool
{
    public function execute(): void
    {
        global $useFile;
        [$tz, $mode] = array_slice($this->argv, 0, 2);
        if ($useFile) {
            require $useFile;
        }
        date_default_timezone_set($tz);
        $offset = (new DateTime())->format('P');
        DB::statement("SET TIME ZONE INTERVAL '{$offset}' HOUR TO MINUTE");
        $out = ['tz' => $tz, 'offset' => $offset, 'mode' => $mode, 'code' => $useFile ? 'file ' . $useFile : 'checkout ' . trim(shell_exec('git rev-parse --short HEAD'))];
        DB::beginTransaction();
        try {
            if ($mode === 's1') {
                DB::statement('ALTER TABLE submissions ALTER COLUMN last_modified TYPE timestamp(6)');
                DB::statement('ALTER TABLE publications ALTER COLUMN last_modified TYPE timestamp(6)');
            }
            $path = 'rr13903m' . substr(md5(uniqid()), 0, 6);
            $j = DB::table('journals')->insertGetId(['path' => $path, 'primary_locale' => 'en', 'enabled' => 1], 'journal_id');
            DB::table('journal_settings')->insert(['journal_id' => $j, 'setting_name' => 'enableOai', 'setting_value' => '1', 'locale' => '']);
            $s = DB::table('sections')->insertGetId(['journal_id' => $j], 'section_id');
            $now = Core::getCurrentDate();
            $stored = $mode === 's1' ? $now . '.5' : $now;
            $sub = DB::table('submissions')->insertGetId(['context_id' => $j, 'status' => 3, 'last_modified' => $stored, 'locale' => 'en'], 'submission_id');
            $pub = DB::table('publications')->insertGetId(['submission_id' => $sub, 'status' => 3, 'section_id' => $s, 'last_modified' => $stored, 'date_published' => substr($now, 0, 10)], 'publication_id');
            DB::table('submissions')->where('submission_id', $sub)->update(['current_publication_id' => $pub]);
            $out['stored'] = DB::table('submissions')->where('submission_id', $sub)->value('last_modified');

            $dao = new \APP\oai\ojs\OAIDAO();
            $ask = function (?string $from, ?string $until) use ($dao, $j) {
                $f = $from === null ? null : OAIUtils::UTCtoTimestamp($from);
                $u = $until === null ? null : OAIUtils::UTCtoTimestamp($until);
                if ($until !== null && strlen($until) == 10) {
                    $u += 86399; // OAI::extractDateParams(): a day-form until is inclusive
                }
                $rows = $dao->getRecordsRecordSetQuery([$j, null], $f, $u, null)->get();
                return [
                    'from' => $from, 'until' => $until, 'count' => count($rows),
                    'datestamps' => array_map(fn ($r) => OAIUtils::UTCDate(strtotime($dao->datetimeFromDB($r->last_modified))), $rows->all()),
                ];
            };
            $all = $ask(null, null);
            $x = $all['datestamps'][0] ?? null;
            $out['datestamp'] = $x;
            $sh = fn (int $d) => gmdate('Y-m-d\TH:i:s\Z', strtotime($x) + $d);
            $day = substr($x, 0, 10);
            $out['asks'] = [
                $all,
                $ask($x, $x),
                $ask(null, $x),
                $ask($x, null),
                $ask(null, $sh(-1)),
                $ask($sh(1), null),
                $ask($day, $day),
                $ask(gmdate('Y-m-d', strtotime($x) + 86400), null),
                $ask(null, gmdate('Y-m-d', strtotime($x) - 86400)),
            ];
        } finally {
            DB::rollBack();
        }
        $out['rolledBack'] = DB::table('journals')->where('path', 'like', 'rr13903m%')->count() === 0;
        echo json_encode($out, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES), "\n";
    }
}

$tool = new Drive13903($argv ?? []);
$tool->execute();
