<?php
// U63 claim check I1: loaded with `php -d auto_prepend_file=<this file>` in front of tools/importExport.php, so
// that every PHP stream (libxml's external DTD loads included, which go through PHP's stream wrappers) goes
// through a proxy at a dead port: the command runs as on a server that reaches no other website. i1.js checks
// the block itself with a plain fetch of NLM's DTD under the same file (the control).
stream_context_set_default(['http' => ['proxy' => 'tcp://127.0.0.1:9', 'request_fulluri' => true, 'timeout' => 5]]);
