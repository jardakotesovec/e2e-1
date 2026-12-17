<?php
// Kept check of the PR review of pkp/pkp-lib#13913, item 3's fix: which written forms of a Crossref DOI hide it on
// the article page under the proposed match (the DOI ending where the written one ends). No app needed.
// Usage: php display-regex.php
$re = fn ($d) => '/' . preg_quote($d, '/') . '(?![^\s"<>.,;:)\]]|[.,;:)\]][^\s"<>.,;:)\]])/i';
$d = '10.1234/jx.2021.1';
foreach (['doi:10.1234/jx.2021.1', 'https://doi.org/10.1234/jx.2021.1.', '(doi:10.1234/JX.2021.1).', 'doi:10.1234/jx.2021.1, p. 3', '[doi:10.1234/jx.2021.1]',
    'doi:10.1234/jx.2021.12', 'doi:10.1234/jx.2021.1_7', 'doi:10.1234/jx.2021.1.2', 'doi:10.1234/jx.2021.1/abc'] as $s) {
    printf("%-40s %s\n", $s, preg_match($re($d), $s) ? 'hidden' : 'shown');
}
