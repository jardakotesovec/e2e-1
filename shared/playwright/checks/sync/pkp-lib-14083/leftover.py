"""What a merged tip still has wrong inside links: every translated string (not only a PR's changed ones) whose href/src
holds a broken placeholder, or a {$name} the English string does not have. Usage:
  python3 -I leftover.py <repo dir> <ref> <label>
Prints one line per (key, target): BROKEN (not a clean {$name}) or NAME (a name the English string lacks; whether
the app fills it is read in the code) or ODD (a space, a non-Latin letter, closing punctuation or no address form), with the locales. Needs git only; seconds per repo."""
import re, subprocess, sys, collections, posixpath
repo, ref, label = sys.argv[1:4]
git = lambda *a: subprocess.run(['git', '-C', repo, *a], capture_output=True, check=True).stdout
files = [f for f in git('ls-tree', '-r', '--name-only', ref).decode().splitlines() if re.search(r'locale/[^/]+/[^/]+\.po$', f)]
raw = subprocess.run(['git', '-C', repo, 'cat-file', '--batch'], input=''.join(f'{ref}:{f}\n' for f in files).encode(), capture_output=True, check=True).stdout
text, i = {}, 0
for f in files:
    j = raw.index(b'\n', i); n = int(raw[i:j].split()[2]); text[f] = raw[j + 1:j + 1 + n].decode('utf8', 'replace'); i = j + 2 + n
def po(t):
    out, key, buf, cur = {}, None, [], None
    for l in t.splitlines():
        m = re.match(r'(msgid|msgstr)(?:\[\d\])? "(.*)"\s*$', l)
        if m and m[1] == 'msgid':
            if key: out[key] = ''.join(buf)
            key, buf, cur = m[2], [], 'id'
        elif m: buf.append(m[2]); cur = 'str'
        elif l.startswith('"'):
            if cur == 'str': buf.append(l.strip()[1:-1])
            else: key += l.strip()[1:-1]
    if key: out[key] = ''.join(buf)
    return {k: v.replace('\\"', '"').replace('\\n', '\n') for k, v in out.items()}
HREF = re.compile(r'''(?:href|src)\s*=\s*(["'])(.*?)\1''', re.S | re.I)
VAR = re.compile(r'\{\$\w+\}')
hits = collections.defaultdict(set)
parsed = {f: po(t) for f, t in text.items()}
for f, strs in parsed.items():
    d, name = posixpath.split(f); base, loc = posixpath.split(d)
    en = parsed.get(f'{base}/en/{name}') or parsed.get(f'{base}/en_US/{name}')
    if en is None or loc in ('en', 'en_US'): continue
    for k, v in strs.items():
        if not v or k not in en: continue
        names = set(VAR.findall(en[k]))
        for _, h in HREF.findall(v):
            odd = set(VAR.findall(h)) - names
            if re.search(r'[{}$<>]', VAR.sub('', h)): hits['BROKEN', base, name, k, h[:120]].add(loc)
            elif re.search(r'\s|[).,;]$|[^\x00-\x7f]', h) or not re.match(r'https?://|mailto:|\{\$|[/#%]', h): hits['ODD', base, name, k, h[:120]].add(loc)
            elif odd: hits['NAME', base, name, k, ' '.join(sorted(odd))].add(loc)
for (kind, base, name, k, h), locs in sorted(hits.items()):
    print(f'{label} {kind} {base}/*/{name} {k} | {h} | {" ".join(sorted(locs))}')
