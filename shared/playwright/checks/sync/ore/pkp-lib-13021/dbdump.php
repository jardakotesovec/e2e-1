<?php
// Kept check of the PR review of pkp/pkp-lib#13021 on `ore`: every row of every table of a database, one JSON line
// per row, sorted, for a before/after diff around `php tools/upgrade.php upgrade` (MySQL or PostgreSQL, read-only).
// Usage: php dbdump.php <mysql|pgsql> <host> <port> <user> <password> <dbname> > dump.txt
[, $driver, $host, $port, $user, $pass, $name] = $argv;
$pdo = new PDO("$driver:host=$host;port=$port;dbname=$name", $user, $pass, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
$tables = $driver === 'mysql'
    ? $pdo->query('SHOW TABLES')->fetchAll(PDO::FETCH_COLUMN)
    : $pdo->query("SELECT tablename FROM pg_tables WHERE schemaname = 'public'")->fetchAll(PDO::FETCH_COLUMN);
sort($tables);
$lines = [];
foreach ($tables as $t) {
    $q = $driver === 'mysql' ? "`$t`" : "\"$t\"";
    foreach ($pdo->query("SELECT * FROM $q", PDO::FETCH_ASSOC) as $row) {
        $lines[] = $t . "\t" . json_encode($row, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    }
    $lines[] = $t . "\t#table";
}
sort($lines);
echo implode("\n", $lines), "\n";
