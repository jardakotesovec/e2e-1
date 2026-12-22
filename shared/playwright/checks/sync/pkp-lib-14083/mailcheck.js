// Every email text of a line, any language, against the variables its mailables declare (mailvars.php's output): prints
// the names no mailable of the template gives, a hint to check in the code (values added at sending are not declared).
//   node mailcheck.js <checkouts dir of the line> <dir of mailvars.php's ojs.json, omp.json, ops.json>
const fs=require('fs'),path=require('path');const [CO,l]=process.argv.slice(2);
const {readPo}=require('../../issues/translated-texts-print-placeholder-codes/list.js');
const agg=new Map();
for(const a of ['ojs','omp','ops']){const root=path.join(CO,a);const vars=JSON.parse(fs.readFileSync(path.join(l,`${a}.json`)));
 // template xml: key -> subject/body msgids; alternates
 const map={};const xs=[];const w=(d)=>{for(const e of fs.readdirSync(d,{withFileTypes:true})){if(/^(node_modules|vendor|\.git|cache|tests|cypress|lib)$/.test(e.name)&&!(d===root&&e.name==='lib'))continue;const p=path.join(d,e.name);if(e.isDirectory())w(p);else if(e.name==='emailTemplates.xml')xs.push(p);}};w(root);if(fs.existsSync(path.join(root,'lib/pkp/registry')))w(path.join(root,'lib/pkp/registry'));
 for(const x of xs)for(const m of fs.readFileSync(x,'utf8').matchAll(/<email\s([^>]*)>/g)){const g=(n)=>(m[1].match(new RegExp(`\\b${n}="([^"]*)"`))||[])[1];const k=g('key'),alt=g('alternateTo');for(const t of ['subject','body']){const id=g(t);if(id)(map[id]??=new Set()).add(alt||k);}}
 const dirs=[];const lr=(d)=>{for(const e of fs.readdirSync(d,{withFileTypes:true})){if(!e.isDirectory()||/^(node_modules|vendor|\.git|cache|tests|cypress|ui-library)$/.test(e.name))continue;const p=path.join(d,e.name);if(e.name==='locale')dirs.push(p);else lr(p);}};lr(root);
 for(const d of dirs)for(const loc of fs.readdirSync(d)){const ld=path.join(d,loc);if(!fs.statSync(ld).isDirectory())continue;for(const f of fs.readdirSync(ld).filter(f=>f.endsWith('.po')))for(const [k,{strs}] of Object.entries(readPo(path.join(ld,f)))){if(!map[k])continue;const s=strs.join(' ');const ns=new Set([...s.matchAll(/\{\$([^{}\s$]+)\}/gu)].map(m=>m[1]));if(!ns.size)continue;
  const ks=[...map[k]];const known=ks.filter(x=>vars[x]);const bad=!known.length?['NO-MAILABLE '+ks]:known.flatMap(x=>Object.entries(vars[x]).flatMap(([c,v])=>[...ns].filter(n=>!v.includes(n)).map(n=>`${n}@${c.split('\\').pop()}`)));
  for(const b of new Set(bad)){const id=`${path.relative(root,d)} | ${k} | ${b}`;const o=agg.get(id)||{};(o[a]??=new Set()).add(loc);agg.set(id,o);}}}}
for(const [id,o] of agg)console.log(id,'|',Object.entries(o).map(([a,s])=>`${a}:${s.has('en')?'EN ':''}${s.size} ${[...s].slice(0,12)}`).join(' ; '));
