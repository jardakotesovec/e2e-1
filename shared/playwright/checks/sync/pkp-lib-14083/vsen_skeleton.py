# For every string a PR changes: its tag skeleton (open/close tag names in
# order; br, hr and img left out, attributes ignored) after the PR, set
# against the English string's skeleton at the same head, and the same for
# the string before the PR. Prints the counts and, per string whose new
# skeleton differs from English, the label, file, key and both skeletons.
import os,json,sys,re
OUT=os.environ.get("OUT","/tmp/pkp-lib-14083")
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from polib2 import parse,git
from html.parser import HTMLParser
SKIP={'br','hr','img','wbr'}
class S(HTMLParser):
    def __init__(s): super().__init__(convert_charrefs=True); s.t=[]
    def handle_starttag(s,t,a):
        if t not in SKIP: s.t.append(t)
    def handle_endtag(s,t):
        if t not in SKIP: s.t.append('/'+t)
def sk(v):
    p=S(); p.feed(v); p.close(); return ' '.join(p.t)
d,head,label=sys.argv[1:4]
o=json.load(open(OUT+'/'+label+'.json'))
en_dir='en' if git(d,'cat-file','-t',head+':locale/en').strip() else 'en_US'
cache={}; same=diff=noen=0; fixed_to_en=0; rows=[]
for r in o['changed']:
    f=r['file']; enf=re.sub(r'locale/[^/]+/',f'locale/{en_dir}/',f,count=1)
    if '/'+en_dir+'/' in f: noen+=1; continue
    if enf not in cache: cache[enf]=parse(git(d,'show',head+':'+enf))
    en=cache[enf].get(('',r['id']))
    if en is None: noen+=1; continue
    n,e,ol=sk(r['new']),sk(en),sk(r['old'])
    if n==e:
        same+=1; fixed_to_en+= (ol!=e)
    else:
        diff+=1; rows.append((f,r['id'],n,e,ol==e))
print(f"{label}: changed {len(o['changed'])}, skeleton = English {same} (of which differed before {fixed_to_en}), differs {diff}, English itself or no English {noen}")
for f,k,n,e,was in rows:
    print(f"  {'WAS-SAME ' if was else ''}{f} {k}\n    new: {n[:300]}\n    en:  {e[:300]}")
