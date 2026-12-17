<?php
// Kept check of the PR review of pkp/pkp-lib#13913, round 2: crossrefReferenceLinking#54/#55's containsDoi() (its two
// lines copied as they are at #54 `38856cac12` and #55 `b192c9627f`) on written forms of a Crossref DOI: "hidden"
// means the article page does not repeat the DOI after the reference. No app needed. Usage: php contains-doi.php
function containsDoi(string $rawCitation, string $doi): bool
{
    $regex = '/' . preg_quote($doi, '/') . '(?![^\s"<>]*[^\s"<>.,;:)\]\/])/i';
    return (bool) preg_match($regex, rawurldecode($rawCitation));
}
$sici = '10.1002/(SICI)1097-0258(19980815)17:15<1661::AID-SIM968>3.0.CO;2-2';
$cases = [
    ['doi:10.1234/jx.2021.1', '10.1234/jx.2021.1'],
    ['https://doi.org/10.1234/jx.2021.1.', '10.1234/jx.2021.1'],
    ['https://doi.org/10.1234/jx.2021.1/', '10.1234/jx.2021.1'],
    ['(doi:10.1234/JX.2021.1).', '10.1234/jx.2021.1'],
    ['[doi:10.1234/jx.2021.1];', '10.1234/jx.2021.1'],
    ['doi:10.1234/jx.2021.1, p. 3', '10.1234/jx.2021.1'],
    ['<a href="https://doi.org/10.1234/jx.2021.1">https://doi.org/10.1234/jx.2021.1</a>', '10.1234/jx.2021.1'],
    ['DOI 10.1234/jx.2021.1 (bare)', '10.1234/jx.2021.1'],
    ['doi:10.1234/jx.2021.12', '10.1234/jx.2021.1'],
    ['doi:10.1234/jx.2021.1_7', '10.1234/jx.2021.1'],
    ['doi:10.1234/jx.2021.1.2', '10.1234/jx.2021.1'],
    ['doi:10.1234/jx.2021.1/abc', '10.1234/jx.2021.1'],
    ['doi:10.1007/978-3-030-12345-6_7 and doi:10.1007/978-3-030-12345-6.', '10.1007/978-3-030-12345-6'],
    ['https://doi.org/10.1002/%28SICI%291097-0258%2819980815%2917%3A15%3C1661%3A%3AAID-SIM968%3E3.0.CO%3B2-2', $sici],
    ['doi:10.1234/50%25-off', '10.1234/50%-off'],
];
foreach ($cases as [$raw, $doi]) {
    printf("%-7s %s  [crossref %s]\n", containsDoi($raw, $doi) ? 'hidden' : 'shown', $raw, $doi);
}
