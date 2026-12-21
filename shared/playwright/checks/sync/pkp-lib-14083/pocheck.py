import os, sys, re, subprocess, json, html
OUT=os.environ.get("OUT","/tmp/pkp-lib-14083")
from html.parser import HTMLParser
VOID={'br','hr','img','input','meta','link','area','base','col','embed','source','track','wbr','param'}
# p and li may omit end tags in HTML, but the issue is about strict markup, so they count.
def git(d,*a): return subprocess.run(['git','-C',d,*a],capture_output=True,text=True).stdout
def unq(s):
    out=[];i=0
    while i<len(s):
        c=s[i]
        if c=='\\' and i+1<len(s):
            n=s[i+1]; out.append({'n':'\n','t':'\t','"':'"','\\':'\\'}.get(n,'\\'+n)); i+=2
        else: out.append(c); i+=1
    return ''.join(out)
def parse(txt):
    ents={};cur=None;key=None;ctx='';mid=None
    def flush():
        pass
    lines=txt.split('\n');e={};field=None
    def done():
        if 'msgid' in e and 'msgstr' in e:
            ents[(e.get('msgctxt',''),e['msgid'])]=e['msgstr']
    for ln in lines:
        m=re.match(r'^(msgctxt|msgid|msgstr)\s+"(.*)"\s*$',ln)
        if m:
            if m.group(1) in ('msgctxt','msgid') and ('msgstr' in e):
                done(); e={}
            field=m.group(1); e[field]=unq(m.group(2)); continue
        m=re.match(r'^"(.*)"\s*$',ln)
        if m and field: e[field]+=unq(m.group(1)); continue
        if not ln.strip() or ln.startswith('#'):
            if 'msgstr' in e: done(); e={}; field=None
    done(); return ents
class P(HTMLParser):
    def __init__(s):
        super().__init__(convert_charrefs=True); s.st=[];s.err=[];s.tags=[];s.data=[]
    def handle_starttag(s,t,a):
        s.tags.append(('<',t,tuple(sorted((x,y or "") for x,y in a))))
        if t not in VOID: s.st.append(t)
    def handle_startendtag(s,t,a): s.tags.append(('<',t,tuple(sorted((x,y or "") for x,y in a))))
    def handle_endtag(s,t):
        s.tags.append(('>',t,()))
        if t in VOID: return
        if s.st and s.st[-1]==t: s.st.pop()
        elif t in s.st:
            while s.st[-1]!=t: s.err.append('unclosed <%s> before </%s>'%(s.st.pop(),t))
            s.st.pop()
        else: s.err.append('stray </%s>'%t)
    def handle_data(s,d): s.data.append(d)
def check(v):
    p=P(); p.feed(v); p.close()
    errs=list(p.err)+['unclosed <%s>'%t for t in p.st]
    d=''.join(p.data)
    if re.search(r'<\s+/?\s*[a-zA-Z]|</\s+[a-zA-Z]|<[a-zA-Z]+\s*/\s+>',v): errs.append('space inside tag')
    if re.search(r'<[a-zA-Z][^>]*$',v) or re.search(r'<[a-zA-Z][^>]*<',v): errs.append('tag not closed by >')
    if re.search(r'=\s*"[^"]*$', ' '.join(re.findall(r'<[^>]*>',v))): errs.append('broken attribute quote')
    return errs
def text(v):
    v=re.sub(r'<[^<>]*>',' ',v); v=html.unescape(v); return re.sub(r'\s+',' ',v).strip()
def ph(v): return sorted(re.findall(r'\{\$[^}]*\}|%[sd]|\{\{[^}]*\}\}',v))
def hrefs(v): return sorted(re.findall(r'(?:href|src)\s*=\s*["\']?([^"\'\s>]+)',v))
def looks_html(v): return bool(re.search(r'</?\s*[a-zA-Z][a-zA-Z0-9]*[\s>/]',v))
out={'changed':[],'remaining':[],'msgid_changed':[]}
d,base,head,label=sys.argv[1:5]
files=[f for f in git(d,'diff','--name-only',base+'...'+head).split('\n') if f.endswith('.po')]
allpo=[f for f in git(d,'ls-tree','-r','--name-only',head).split('\n') if f.endswith('.po')]
for f in allpo:
    h=parse(git(d,'show',head+':'+f))
    b=parse(git(d,'show',base+':'+f)) if f in files else h
    if f in files:
        for k in set(b)-set(h): out['msgid_changed'].append((f,k[1],'removed'))
        for k in set(h)-set(b): out['msgid_changed'].append((f,k[1],'added'))
    for k,v in h.items():
        if not k[1]: continue
        ov=b.get(k)
        if ov is not None and ov!=v:
            r={'file':f,'id':k[1],'before':check(ov),'after':check(v)}
            if text(ov)!=text(v): r['text']=[text(ov),text(v)]
            if ph(ov)!=ph(v): r['ph']=[ph(ov),ph(v)]
            if hrefs(ov)!=hrefs(v): r['href']=[hrefs(ov),hrefs(v)]
            r['old']=ov; r['new']=v
            out['changed'].append(r)
        elif looks_html(v):
            e=check(v)
            if e: out['remaining'].append({'file':f,'id':k[1],'errs':e,'val':v})
json.dump(out,open(OUT+'/'+label+'.json','w'),ensure_ascii=False,indent=1)
c=out['changed']
print(label,'files',len(files),'changed strings',len(c),'still-broken-after',sum(1 for r in c if r['after']),'text-diff',sum(1 for r in c if 'text' in r),'ph-diff',sum(1 for r in c if 'ph' in r),'href-diff',sum(1 for r in c if 'href' in r),'clean-before(no err found)',sum(1 for r in c if not r['before']),'remaining-untouched-broken',len(out['remaining']),'msgid-changes',len(out['msgid_changed']))
