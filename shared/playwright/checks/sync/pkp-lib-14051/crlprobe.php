<?php
// Runs CrossrefReferenceLinkingPlugin::extractDoi() of a plugin file, lifted out verbatim, over a case list.
$src = file_get_contents($argv[1]);
preg_match('/public function extractDoi\(string \$rawCitation\): \?string\s*(\{.*?\n    \})/s', $src, $m) or die("no extractDoi\n");
eval('function extractDoi(string $rawCitation): ?string ' . $m[1]);
$cases = json_decode(file_get_contents($argv[2]), true);
foreach ($cases['extract'] as $s) echo json_encode(['in' => $s, 'doi' => extractDoi($s)], JSON_UNESCAPED_SLASHES|JSON_UNESCAPED_UNICODE|JSON_INVALID_UTF8_SUBSTITUTE), "\n";
