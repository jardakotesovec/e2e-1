"""Round 6 (the placeholder PRs): every string a PR changes, its edits as [[old=>new]] spans, each span judged by script:
  mech   only brackets, spaces, quotes or capitals of a code change and the clean name is one the English string has
  read   everything else, for a reader
Also, per string: codes of the English one the new text lacks (LACKS), codes the English one has not (EXTRA), a text
between the codes that changed, and a code still damaged.
  python3 -I codes.py <repo dir> <base ref> <head ref> <label>      # writes $OUT/codes-<label>.json, prints counts
  python3 -I codes.py --read <label> …                              # the distinct `read` edits of the labels, one block each"""
import collections, difflib, json, os, posixpath, re, subprocess, sys
OUT = os.environ.get('OUT', '/tmp/pkp-lib-14083')
U = re.compile(r'\\(.)')
def un(s): return U.sub(lambda m: {'n': '\n', 't': '\t', 'r': '\r'}.get(m[1], m[1]), s)
def po(t):
    out = {}; k = None; b = []; cur = None
    def fl():
        if k: out[k] = un(''.join(b))
    for l in t.splitlines():
        l = l.strip()
        m = re.match(r'(msgid_plural|msgid|msgstr)(?:\[\d\])? "(.*)"$', l)
        if m and m[1] == 'msgid': fl(); k = m[2]; b = []; cur = 'i'
        elif m and m[1] == 'msgstr': b.append(m[2]); cur = 's'
        elif m: cur = None
        elif l.startswith('"') and cur == 's': b.append(l[1:-1])
        elif l.startswith('"') and cur == 'i': k += l[1:-1]
        elif l.startswith('#~'): cur = None
    fl(); return out
CODE = re.compile(r'\{\$([^{}\s$]+)\}')
names = lambda s: [m for m in CODE.findall(s)]
key = lambda s: re.sub(r'[\W_]', '', s).lower()
TOK = re.compile(r'\{\$\w+\}|\w+|\s+|.', re.S)
def spans(a, b):
    A, B = TOK.findall(a), TOK.findall(b); ops = [o for o in difflib.SequenceMatcher(None, A, B, autojunk=False).get_opcodes()]
    out = []
    for t, i, j, k, l in ops:
        if t == 'equal':
            if out and len(''.join(A[i:j])) <= 3 and (i, k) == (out[-1][1], out[-1][3]) and j < len(A): out[-1] = (out[-1][0], j, out[-1][2], l)
            continue
        if out and out[-1][1] == i and out[-1][3] == k: out[-1] = (out[-1][0], j, out[-1][2], l)
        else: out.append((i, j, k, l))
    r = []
    for i, j, k, l in out:
        while i < j and k < l and A[i] == B[k] and A[i].isspace(): i += 1; k += 1
        while i < j and k < l and A[j-1] == B[l-1] and not re.match(r'[{}$)]', A[j-1]): j -= 1; l -= 1
        r.append((''.join(A[max(0, i-6):i])[-28:], ''.join(A[i:j]), ''.join(B[k:l]), ''.join(A[j:j+6])[:28]))
    return r
if __name__ == '__main__' and sys.argv[1] != '--read':
    D, BASE, HEAD, LABEL = sys.argv[1:5]
    git = lambda *a, **k: subprocess.run(['git', '-C', D, *a], capture_output=True, check=True, **k).stdout
    fs = [f for f in git('diff', '--name-only', BASE, HEAD).decode().splitlines() if f.endswith('.po')]
    have = set(git('ls-tree', '-r', '--name-only', HEAD).decode().splitlines())
    want = {}
    for f in fs:
        d, n = posixpath.split(f); b = posixpath.dirname(d)
        want[f] = next((e for e in (f'{b}/en/{n}', f'{b}/en_US/{n}') if e in have), None)
    def load(ref, files):
        files = sorted(set(files)); raw = git('cat-file', '--batch', input=''.join(f'{ref}:{f}\n' for f in files).encode()); i = 0; o = {}
        for f in files:
            j = raw.index(b'\n', i); n = int(raw[i:j].split()[2]); o[f] = po(raw[j+1:j+1+n].decode()); i = j+2+n
        return o
    N = load(HEAD, fs + [e for e in want.values() if e]); O = load(BASE, fs); rows = []; keys = 0
    for f in fs:
        if O[f].keys() != N[f].keys(): keys += 1
        for k in N[f]:
            o, n = O[f].get(k), N[f][k]
            if o == n or o is None: continue
            en = N[want[f]].get(k) if want[f] else None; E = set(names(en or ''))
            sp = spans(o, n); mech = all(key(a) == key(b) and (not names(b) or set(names(b)) <= E) for _, a, b, _ in sp)
            rest = CODE.sub('', n)
            rows.append(dict(file=f, loc=posixpath.dirname(f).split('/')[-1], key=k, old=o, new=n, en=en, spans=sp, mech=mech, lacks=sorted(E - set(names(n))), extra=sorted(set(names(n)) - E), odd=re.findall(r'.{0,12}[{}$].{0,12}', rest)[:3]))
    os.makedirs(OUT, exist_ok=True); json.dump(rows, open(f'{OUT}/codes-{LABEL}.json', 'w'), ensure_ascii=False)
    print(LABEL, 'files', len(fs), 'strings', len(rows), 'mech', sum(r['mech'] for r in rows), 'lacks', sum(bool(r['lacks']) for r in rows), 'extra', sum(bool(r['extra']) for r in rows), 'odd', sum(bool(r['odd']) for r in rows), 'no English', sum(r['en'] is None for r in rows), 'files with other keys', keys)
elif __name__ == '__main__':
    g = collections.OrderedDict()
    for lab in sys.argv[2:]:
        for r in json.load(open(f'{OUT}/codes-{lab}.json')):
            if r['mech'] and not r['extra'] and not r['odd']: continue
            sp = ' '.join(f'…{a}[[{b}=>{c}]]{d}…' for a, b, c, d in r['spans']); e = g.setdefault((r['key'], sp), dict(r, where={}))
            e['where'].setdefault(lab, set()).add(r['loc'])
    by = collections.OrderedDict()
    for (k, sp), r in g.items(): by.setdefault(k, []).append((sp, r))
    for k, l in sorted(by.items()):
        print(f'\n# {k}\n  EN: {(l[0][1]["en"] or "NONE")[:int(os.environ.get("ENLEN", 420))]!r}')
        for sp, r in l:
            w = sorted({x for s in r['where'].values() for x in s}); print(f'  {",".join(w)} ({",".join(r["where"])}) {sp}' + (f' LACKS {r["lacks"]}' if r['lacks'] else '') + (f' EXTRA {r["extra"]}' if r['extra'] else '') + (f' ODD {r["odd"]}' if r['odd'] else ''))
