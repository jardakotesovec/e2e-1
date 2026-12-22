"""Every translated string at a ref whose markup is off in a way pocheck.py and leftover.py do not see: a stray backslash,
typographic quotes round an attribute, an attribute that is unquoted, renamed or valued unlike the English one, a link
with no href, an address with no real host. Usage: python3 -I scan.py <repo dir> <ref> <label>
One line per kind, key and text, with the locales. Many ATTRVAL lines are only another order of classes or "_new" for
"_blank": read them against the English string."""
import collections, posixpath, re, subprocess, sys
D, REF, LABEL = sys.argv[1:4]
def git(*a, **k): return subprocess.run(['git', '-C', D, *a], capture_output=True, check=True, **k).stdout
U=re.compile(r'\\(.)')
def un(s): return U.sub(lambda m:{'n':'\n','t':'\t','r':'\r'}.get(m[1],m[1]),s)
def po(t):
    out={};k=None;b=[];cur=None
    def fl():
        if k: out[k]=un(''.join(b))
    for l in t.splitlines():
        l=l.strip()
        m=re.match(r'(msgid|msgstr)(?:\[\d\])? "(.*)"$',l)
        if m and m[1]=='msgid': fl(); k=m[2]; b=[]; cur='i'
        elif m: b.append(m[2]); cur='s'
        elif l.startswith('"') and cur=='s': b.append(l[1:-1])
        elif l.startswith('"') and cur=='i': k+=l[1:-1]
        elif l.startswith('#~'): cur=None
    fl(); return out
def load(ref):
    fs=[f for f in git('ls-tree','-r','--name-only',ref).decode().splitlines() if re.search(r'locale/[^/]+/[^/]+\.po$',f)]
    raw=git('cat-file','--batch',input=''.join(f'{ref}:{f}\n' for f in fs).encode());i=0;o={}
    for f in fs:
        j=raw.index(b'\n',i);n=int(raw[i:j].split()[2]);o[f]=po(raw[j+1:j+1+n].decode('utf8','replace'));i=j+2+n
    return o
def en(P,f):
    dd,n=posixpath.split(f);b,l=posixpath.split(dd)
    return P.get(f'{b}/en/{n}') or P.get(f'{b}/en_US/{n}') or {}
TAG=re.compile(r'<\s*/?\s*[A-Za-z][^<>]*>?')
ATT=re.compile(r'''([^\s=<>"'/]+)\s*=\s*("[^"]*"|'[^']*'|[^\s>]*)''')
def scan(H,r):
    o=[]
    for f in H:
        E=en(H,f);loc=f.split('/')[-2]
        if loc in('en','en_US'):E=H[f]
        for k,v in H[f].items():
            if 'cliUsage' in k or 'sage' in k: continue
            e=E.get(k)
            if e is None: continue
            def add(kind,t): o.append((kind,r,k,loc.split('@')[0],t[:150]))
            if '\\' in v and v.count('\\')>e.count('\\'):
                i=v.index('\\');add('BACKSLASH',v[max(0,i-30):i+30])
            for t in TAG.findall(v):
                if re.search('[“”„«»‘’″]',t): add('QUOTE',t)
                if re.match(r'<\s*a\b',t) and not re.search(r'\b(href|name|id)\s*=',t): add('NOHREF',t)
                body=re.sub(r'^<\s*/?\s*\w+|/?>$','',t)
                rest=ATT.sub('',body).strip(' /\n\t')
                if rest and not re.search('[“”„]',t): add('JUNK',t)
                ea=dict(ATT.findall(' '.join(TAG.findall(e))))
                for a,val in ATT.findall(body):
                    vv=val.strip('"\'')
                    if not re.fullmatch(r'[a-zA-Z-]+',a): add('ATTRNAME',t)
                    elif a in('href','src'):
                        if val[:1] not in '"\'' : add('UNQUOTED',t)
                    elif a in('rel','class','target','border','id','width','height','type') and a in ea and ea[a].strip('"\'').strip('_')!=vv.strip('_') : add('ATTRVAL',f'{a}={vv} EN {ea[a]}')
                    elif a in('rel','class','target','border') and re.search(r'[^\x00-\x7f]|\s$|^\s',vv): add('ATTRVAL',f'{a}={vv}')
            # fewer links than english
            # visible addresses glued
            for h in re.findall(r'(?:href|src)\s*=\s*"([^"]*)"',v):
                if re.match(r'https?://',h):
                    m=re.match(r'https?://([^/]*)',h)[1]
                    if '{$' in m: continue
                    if not re.fullmatch(r'[a-z0-9.-]+\.[a-z]{2,6}(:\d+)?',m) or h.count('://')>1: add('HOST',h)
                if '{$' not in h and not re.match(r'https?://|mailto:|/|#',h): add('RELATIVE',h)
    return o

g = collections.defaultdict(set)
for a in scan(load(REF), LABEL): g[a[:3] + (a[4],)].add(a[3])
for k in sorted(g): print(*k[:3], '|', k[3].replace('\n', ' '), '|', ' '.join(sorted(g[k])))
