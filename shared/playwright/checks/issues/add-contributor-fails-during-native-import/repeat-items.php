<?php
// Makes a long Native XML import file out of a short one: takes the files out of the exported items and
// repeats the items <n> times.            php repeat-items.php native.xml import.xml 300
// With a PDF, the items keep their files, each with this PDF as its content:
//                                         php repeat-items.php native.xml import.xml 30 article.pdf
ini_set('memory_limit', '-1');
[, $in, $out, $n] = $argv;
$xml = file_get_contents($in);
if (isset($argv[4])) {
    $pdf = file_get_contents($argv[4]);
    $xml = preg_replace_callback('~<embed encoding="base64">[^<]*</embed>~', fn () => '<embed encoding="base64">' . base64_encode($pdf) . '</embed>', $xml);
    $xml = preg_replace('~filesize="\d+"~', 'filesize="' . strlen($pdf) . '"', $xml);
} else {
    $xml = preg_replace('~<(submission_file|article_galley|preprint_galley|publication_format)\b.*?</\1>~s', '', $xml);
}
$start = strpos($xml, "\n", strpos($xml, 'xsi:schemaLocation')); // after the root element
preg_match('~</(articles|monographs|preprints)>~', $xml, $end, PREG_OFFSET_CAPTURE);
$items = substr($xml, $start, $end[0][1] - $start);
$file = fopen($out, 'w');
fwrite($file, substr($xml, 0, $start));
for ($i = 0; $i < (int) $n; $i++) {
    fwrite($file, $items);
}
fwrite($file, substr($xml, $end[0][1]));
