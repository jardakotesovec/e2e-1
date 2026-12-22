<?php
// What each email is given, by the mailables themselves (3.4 on), for mailcheck.js: {template key: {class: [variables]}}.
//   PKP_CONFIG_FILE=<app root>/config.test.inc.php OUTF=<dir>/<app>.json php mailvars.php <app root>
$root = $argv[1]; chdir($root); $argv = [$argv[0]]; $_SERVER['argv'] = $argv;
require $root . '/tools/bootstrap.php';
$out = [];
$classes = APP\facades\Repo::mailable()->map()->all();
foreach (glob("$root/{lib/pkp/classes,classes}/mail/mailables/*.php", GLOB_BRACE) as $f) { $n = (str_contains($f, 'lib/pkp/') ? 'PKP' : 'APP') . '\\mail\\mailables\\' . basename($f, '.php'); $classes[] = $n; }
foreach (array_unique($classes) as $c) {
    try { if ((new ReflectionClass($c))->isAbstract()) continue; $k = $c::getEmailTemplateKey(); if (!$k) continue; $out[$k][$c] = array_keys($c::getDataDescriptions()); } catch (Throwable $e) { fwrite(STDERR, "$c: " . $e->getMessage() . "\n"); }
}
file_put_contents($_SERVER['OUTF'] ?? getenv('OUTF'), json_encode($out));
echo count($out), "\n";
