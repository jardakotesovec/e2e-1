import os, json,sys,re,collections
OUT=os.environ.get("OUT","/tmp/pkp-lib-14083")
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from polib2 import parse,hrefs,ph,git
d,head,label=sys.argv[1:4]
o=json.load(open(OUT+'/'+label+'.json'))
encache={}
for r in o['changed']:
    f=r['file']; enf=re.sub(r'^locale/[^/]+/','locale/'+('en' if git(d,'cat-file','-t',head+':locale/en') .strip() else 'en_US')+'/',f)
    if enf not in encache: encache[enf]=parse(git(d,'show',head+':'+enf))
    en=encache[enf].get(('',r['id']))
    if en is None: continue
    old,new,E=collections.Counter(hrefs(r['old'])),collections.Counter(hrefs(r['new'])),collections.Counter(hrefs(en))
    lost=[h for h in (old-new) if h in E and new[h]<E[h]]
    pold,pnew,pen=collections.Counter(ph(r['old'])),collections.Counter(ph(r['new'])),collections.Counter(ph(en))
    plost=[h for h in (pold-pnew) if h in pen and pnew[h]<pen[h]]
    if lost or plost: print(label,f,r['id'],'LOST-LINK',lost,'LOST-PH',plost)
