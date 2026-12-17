<?php
namespace PKP\citation { class Citation { public $d=[]; function __construct(public string $raw){} function getRawCitation(){return $this->raw;} function setData($k,$v){$this->d[$k]=$v;} } }
namespace {
$dir = $argv[1];
spl_autoload_register(function($c) use ($dir){ if (str_starts_with($c,'PKP\\pid\\')) require "$dir/pid/".substr($c,8).".php"; if ($c==='PKP\\citation\\pid\\ExtractPidsHelper') require "$dir/cpid/ExtractPidsHelper.php"; });
$in = json_decode(file_get_contents($argv[2]), true);
$out = [];
foreach ($in['extract'] as $s) { $c = (new PKP\citation\pid\ExtractPidsHelper)->execute(new PKP\citation\Citation($s)); $out[] = ['in'=>$s, 'helper'=>$c->d]; }
foreach ($in['valid'] as $s) { $p = PKP\pid\Doi::extractFromString($s) ?: PKP\pid\Doi::removePrefix($s); $out[] = ['in'=>$s, 'parsed'=>$p, 'valid'=>PKP\pid\Doi::isValid($p)]; }
echo json_encode($out, JSON_PRETTY_PRINT|JSON_UNESCAPED_SLASHES|JSON_UNESCAPED_UNICODE|JSON_INVALID_UTF8_SUBSTITUTE), "\n";
}
