<?php
// U63 claim check I1: the control of offline-prepend.php. Run by i1.js with and without
// `-d auto_prepend_file=offline-prepend.php` (auto_prepend_file is not applied to `php -r`, hence a file):
// a plain fetch of NLM's PubMed DTD, and libxml validating an empty ArticleSet against the DTD at NLM's address.
$r = @file_get_contents('https://dtd.nlm.nih.gov/ncbi/pubmed/in/PubMed.dtd');
echo 'fetch: ', $r === false ? 'FAIL ' . (error_get_last()['message'] ?? '') : 'OK ' . strlen($r), "\n";
libxml_use_internal_errors(true);
$d = new DOMDocument();
$d->loadXML('<?xml version="1.0"?><!DOCTYPE ArticleSet PUBLIC "-//NLM//DTD PubMed 2.8//EN" "https://dtd.nlm.nih.gov/ncbi/pubmed/in/PubMed.dtd"><ArticleSet/>', LIBXML_DTDLOAD | LIBXML_DTDVALID);
echo 'libxml: ', implode(' | ', array_map(fn ($e) => trim($e->message), libxml_get_errors())), "\n";
