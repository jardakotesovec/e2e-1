"""Kept check of the regression read of pkp/crossref-ojs#111 and pkp/crossref-ops#84 (pkp/pkp-lib#13021) on `main`:
validates Crossref deposit files against Crossref's own schema with an XSD 1.1 processor (Python `xmlschema`), since
crossref5.5.0.xsd uses xsd:assert, which libxml (PHP's check) cannot read.

The schema set is Crossref's public repository (gitlab.com/crossref/schema, `schemas/`), fetched into an empty directory
of its own; the remote imports (w3.org xml.xsd and mathml3.xsd) are mapped to the copies the set carries.
`xmlschema` and `elementpath` are pure-Python wheels from PyPI, put on the path from a directory given as an argument
(no pip on the VM), unpacked into one directory (`python3 -I -m zipfile -e <wheel> <dir>`):
python3 -I validate.py <unpacked dir> <schemas dir> <5.5.0|5.4.0> <file.xml>...
Prints one JSON line per file: {"file", "valid", "errors": [first three reasons with their paths]}.
"""
import json
import os
import sys

wheels, schemas, version, files = sys.argv[1], os.path.abspath(sys.argv[2]), sys.argv[3], sys.argv[4:]
sys.path.insert(0, os.path.abspath(wheels))
import xmlschema  # noqa: E402

local = {
    'http://www.w3.org/2009/01/xml.xsd': os.path.join(schemas, 'xml.xsd'),
    'http://www.w3.org/Math/XMLSchema/mathml3/mathml3.xsd': os.path.join(schemas, 'standard-modules', 'mathml3', 'mathml3.xsd'),
}


def mapper(uri):
    return local.get(uri, uri)


cls = xmlschema.XMLSchema11 if version.startswith('5.5') else xmlschema.XMLSchema10
schema = cls(os.path.join(schemas, f'crossref{version}.xsd'), uri_mapper=mapper, allow='local')
for f in files:
    errors = []
    for e in schema.iter_errors(f):
        errors.append(f'{e.path}: {e.reason}'[:400])
        if len(errors) >= 3:
            break
    print(json.dumps({'file': os.path.basename(f), 'schema': version, 'valid': not errors, 'errors': errors}, ensure_ascii=False))
