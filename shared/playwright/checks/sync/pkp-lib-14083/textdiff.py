import os, json,sys,difflib
OUT=os.environ.get("OUT","/tmp/pkp-lib-14083")
for L in sys.argv[1:]:
    for r in json.load(open(OUT+'/'+L+'.json'))['changed']:
        if 'text' not in r: continue
        a,b=r['text'][0].split(' '),r['text'][1].split(' ')
        sm=difflib.SequenceMatcher(None,a,b,autojunk=False)
        ch=['[-%s-]{+%s+}'%(' '.join(a[i1:i2]),' '.join(b[j1:j2])) for op,i1,i2,j1,j2 in sm.get_opcodes() if op!='equal']
        print(L,r['file'].replace('locale/',''),r['id'],' '.join(ch)[:300])
