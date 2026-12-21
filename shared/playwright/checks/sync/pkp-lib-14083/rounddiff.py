# Each string an edit changes between two rounds' heads: PREV holds the
# earlier round's pocheck.py output, OUT the later one's.
import json,sys,difflib,os
OUT=os.environ.get('OUT','/tmp/pkp-lib-14083')
seen={}
for L in sys.argv[1:]:
    r2={(c['file'],c['id']):c for c in json.load(open(os.environ['PREV']+'/'+L+'.json'))['changed']}
    r3={(c['file'],c['id']):c for c in json.load(open(OUT+'/'+L+'.json'))['changed']}
    for k,c in r3.items():
        a=r2[k]['new'] if k in r2 else c['old']; src='r2' if k in r2 else 'base'
        b=c['new']
        if a==b: continue
        sm=difflib.SequenceMatcher(None,a,b,autojunk=False); ops=[]
        for t,i1,i2,j1,j2 in sm.get_opcodes():
            if t!='equal': ops.append(f'{a[max(0,i1-25):i1]}[[{a[i1:i2]}=>{b[j1:j2]}]]{a[i2:i2+20]}'.replace('\n','\\n'))
        key=(k[0].split('/locale/')[-1].split('/')[0] if '/locale/' in k[0] else k[0].split('/')[1],k[1],tuple(ops))
        seen.setdefault(key,[]).append(L+':'+src)
for (loc,i,ops),Ls in sorted(seen.items()):
    print(f'* {loc} {i}  ({", ".join(Ls)})')
    for o in ops: print('     ',o)
