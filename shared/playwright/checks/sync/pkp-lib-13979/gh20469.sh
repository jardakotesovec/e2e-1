#!/usr/bin/env bash
# PR review of pkp/pkp-lib#13979, round 3: does OMP's PHP 8.3 server die (php-src GH-20469)
# on a press's first category page after the Catalog page, once the two class_exists()
# preloads of lib/pkp/includes/bootstrap.php (pkp/pkp-lib#12915) are gone?
#
# Each trial starts a fresh `php -S` (cold OPcache, so the inheritance cache is rebuilt),
# opens the Catalog page, then a category page, and records each answer's status or a
# dropped connection, and the server's exit status.
#
# usage: gh20469.sh <app root> <config file> <port> <trials> [<category path>]
#   e.g. gh20469.sh checkouts/omp checkouts/omp/config.test.inc.php 8177 20 applied-science
set -u
root=$(cd "$1" && pwd); cfg=$(cd "$(dirname "$2")" && pwd)/$(basename "$2"); port=$3; n=$4; cat=${5:-applied-science}
base="http://127.0.0.1:$port/index.php/publicknowledge/en"
dead=0; ok=0
for i in $(seq 1 "$n"); do
    log=$(mktemp)
    PKP_CONFIG_FILE="$cfg" php -d max_execution_time=120 -S 127.0.0.1:"$port" -t "$root" > "$log" 2>&1 &
    pid=$!
    for _ in $(seq 1 50); do curl -s -o /dev/null "http://127.0.0.1:$port/" && break; sleep 0.1; done
    a=$(curl -s -o /dev/null -w '%{http_code}' --max-time 60 "$base/catalog" || echo drop)
    b=$(curl -s -o /dev/null -w '%{http_code}' --max-time 60 "$base/catalog/category/$cat" || echo drop)
    sleep 0.3
    if kill -0 "$pid" 2>/dev/null; then st=alive; kill "$pid"; wait "$pid" 2>/dev/null; else wait "$pid"; st="exit $?"; fi
    case "$b" in 200) ok=$((ok+1));; *) dead=$((dead+1));; esac
    echo "trial $i: catalog $a, category $b, server $st"
    rm -f "$log"
done
echo "summary: $ok of $n category pages answered 200, $dead failed"
