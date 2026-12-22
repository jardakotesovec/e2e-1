<?php
// U41 A36, the locks alone: two connections on a copy of `credit_contributor_roles`, on MySQL or MariaDB.
// One plays the import: an open transaction that has stored a newer contributor's role, with or without the
// DELETE that matches no row before it (today's code, the fix). The other plays "Add Contributor": its DELETE
// that matches no row (today's code), then its INSERT. Prints which statement waits (error 1205 after 3 s).
//   php locks.php <port> <database>       user and password pkp; the copy is dropped at the end
[, $port, $db] = $argv;
$connect = fn () => new PDO("mysql:host=127.0.0.1;port={$port};dbname={$db}", 'pkp', 'pkp', [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
$import = $connect();
$add = $connect();
$t = 'u41c_copy';
$import->exec("DROP TABLE IF EXISTS {$t}");
$import->exec("CREATE TABLE {$t} LIKE credit_contributor_roles");
$import->exec("INSERT INTO {$t} SELECT * FROM credit_contributor_roles");
$import->query("ANALYZE TABLE {$t}")->fetchAll();
$add->exec('SET SESSION innodb_lock_wait_timeout = 3');
$new = (int) $import->query("SELECT MAX(contributor_id) FROM {$t}")->fetchAll()[0][0] + 10; // the added contributor
$newer = $new + 1; // the import's next one
echo $import->query('SELECT VERSION()')->fetchAll()[0][0], "\n";
foreach (['REPEATABLE READ', 'READ COMMITTED'] as $level) {
    foreach ([true, false] as $importDeletes) {
        foreach ([
            'DELETE' => "DELETE FROM {$t} WHERE contributor_id = {$new} AND credit_role_id IS NOT NULL AND 1 = 1",
            'INSERT' => "INSERT INTO {$t} (contributor_id, contributor_role_id) VALUES ({$new}, 1)",
        ] as $name => $statement) {
            $import->exec("SET TRANSACTION ISOLATION LEVEL {$level}");
            $import->exec('START TRANSACTION');
            if ($importDeletes) {
                $import->exec("DELETE FROM {$t} WHERE contributor_id = {$newer} AND credit_role_id IS NOT NULL AND 1 = 1");
            }
            $import->exec("INSERT INTO {$t} (contributor_id, contributor_role_id) VALUES ({$newer}, 1)");
            try {
                $add->exec($statement);
                $result = 'goes through';
            } catch (PDOException $e) {
                $result = "waits (error {$e->errorInfo[1]})";
            }
            printf("import at %-15s, %-14s | the add's %s %s\n", $level, $importDeletes ? 'DELETE, INSERT' : 'INSERT only', $name, $result);
            $import->exec('ROLLBACK');
            $add->exec("DELETE FROM {$t} WHERE contributor_id = {$new} AND contributor_role_id = 1");
        }
    }
}
$import->exec("DROP TABLE {$t}");
