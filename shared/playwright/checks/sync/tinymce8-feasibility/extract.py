import sys, re, json, collections
TAG = re.compile(r'<\s*/?\s*[a-zA-Z][^>]*>')
def unesc(s):
    out=[];i=0
    m={'n':'\n','t':'\t','r':'\r','\\':'\\','b':'\b','f':'\f','v':'\v'}
    while i<len(s):
        c=s[i]
        if c=='\\' and i+1<len(s):
            n=s[i+1]
            if n in m: out.append(m[n]); i+=2; continue
            out.append(n); i+=2; continue
        out.append(c); i+=1
    return ''.join(out)
items={}
for path in sys.argv[1:]:
    table=None
    for line in open(path,encoding='utf-8',errors='replace'):
        if table is None:
            mm=re.match(r'COPY (?:public\.)?(\w+) ',line)
            if mm: table=mm.group(1)
            continue
        if line.startswith('\\.'): table=None; continue
        if table in ('event_log_settings','email_log','notification_settings','sessions','metrics','usage_stats_temporary_records','jobs','failed_jobs','plugin_settings','site','event_log'): continue
        for v in line.rstrip('\n').split('\t'):
            if v=='\\N' or '<' not in v: continue
            v=unesc(v)
            if not TAG.search(v) or len(v)>6000: continue
            if v.startswith('a:') or v.startswith('{"') or v.startswith('O:'): continue
            skel=re.sub(r'>[^<]+<','>T<',TAG.sub(lambda m: re.sub(r'="[^"]*"','=""',m.group(0)),v))[:300]
            key=(skel)
            if key not in items: items[key]=(table,path.split('/')[-4]+'/'+path.split('/')[-3],v)
res=[{'src':t+' '+p,'html':v} for (t,p,v) in items.values()]
json.dump(res,open(__import__('os').environ.get('TMCE_WORK','/tmp/tmce8')+'/corpus-db.json','w'),ensure_ascii=False,indent=0)
c=collections.Counter(r['src'].split()[0] for r in res)
print(len(res)); print(c.most_common(30))
