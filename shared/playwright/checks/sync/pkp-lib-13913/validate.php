<?php
// Validates a Crossref XML file against Crossref's published schema (fetched from crossref.org), as "Export DOIs"
// does on an install that reaches it. Prints one JSON line: valid, and the first errors.
// Usage: php validate.php <file.xml> (the schema version is the root element's namespace: 5.5.0 on main, 5.3.1/5.4.0 on 3.5)
libxml_use_internal_errors(true);
$doc = new DOMDocument('1.0', 'utf-8');
$doc->load($argv[1]);
preg_match('#/schema/([0-9.]+)$#', $doc->documentElement->namespaceURI, $m);
$schema = 'https://www.crossref.org/schemas/crossref' . $m[1] . '.xsd';
$valid = $doc->schemaValidate($schema);
// Errors only: the schema's own imports raise warnings about a namespace imported twice.
$errors = array_values(array_filter(libxml_get_errors(), fn ($e) => $e->level >= LIBXML_ERR_ERROR));
$errors = array_map(fn ($e) => trim($e->message) . ' (line ' . $e->line . ')', array_slice($errors, 0, 8));
echo json_encode(['schema' => $m[1], 'valid' => $valid, 'errors' => $errors]), "\n";
