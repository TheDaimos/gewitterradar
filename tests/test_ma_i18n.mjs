import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {translate,usesGerman,pdfLanguage} from '../frontend/modules/monitored-areas/i18n.js';

const OWN=['Dansk','Español','Français','Nederlands','Polski','Português','Svenska','Italiano','Norsk bokmål','Suomi','Čeština','Ελληνικά','Magyar'];
const DIALECTS=['Boarisch','Plattdüütsch','Sächs’sch','Schwäbisch'];
const dir=new URL('../frontend/modules/monitored-areas/',import.meta.url);
const literal=String.raw`('(?:[^'\\\n]|\\.)*'|\x60(?:[^\x60\\]|\\.)*\x60)`,pair=new RegExp(String.raw`\bt\(\s*${literal}\s*,\s*${literal}\s*\)`,'g');

test('19 languages: German and English at the call site, 13 complete tables, dialects fall back to German',()=>{
 assert.equal(translate('Deutsch','Abbrechen','Cancel'),'Abbrechen');
 assert.equal(translate('English','Abbrechen','Cancel'),'Cancel');
 const texts=['journal.js','analysis.js','maintenance.js','transfer.js','column-profile.js','ha-entities.js','journal-export.js','analysis-export.js','loading.js']
  .flatMap(name=>[...fs.readFileSync(new URL(name,dir),'utf8').matchAll(pair)].map(found=>[found[1],found[2]].map(text=>text.slice(1,-1).replace(/\\'/g,"'").replace(/\$\{(?:[^{}]|\{[^{}]*\})*\}/g,'7'))));
 assert.ok(texts.length>150);
 // Every text pair of the dialogs must have a table entry; a few are identical in all languages.
 const source=fs.readFileSync(new URL('i18n.js',dir),'utf8');
 const keys=eval(source.slice(source.indexOf('const K=[')+8,source.indexOf('const T={')).trim().replace(/;$/,''));
 const known=keys.filter(key=>key.includes('{0}')).map(key=>new RegExp('^'+key.split(/\{\d\}/).map(part=>part.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('(.*?)')+'$'));
 const identical=new Set(['Standard','Status','Google Maps','Radius km','500 m','1 km','2 km']);
 assert.deepEqual(texts.map(([,en])=>en).filter(en=>!identical.has(en)&&!keys.includes(en)&&!known.some(pattern=>pattern.test(en))),[]);
 for(const language of OWN){assert.equal(usesGerman(language),false);
  assert.notEqual(translate(language,'Abbrechen','Cancel'),'Cancel',language);}
 for(const language of DIALECTS){assert.equal(usesGerman(language),true);assert.equal(translate(language,'nur deutsch','not listed'),'nur deutsch');}
});

test('values are placed into translated texts and no table entry is lost',async()=>{
 assert.equal(translate('Français','Mehr laden (2 von 9)','Load more (2 of 9)'),'Charger plus (2 sur 9)');
 for(const [de,en] of [['Abbrechen','Cancel'],['ohne Blitzdaten','without data'],['läuft noch','still working']])
  for(const language of OWN)assert.notEqual(translate(language,de,en),en,`${language} ${en}`);
 assert.equal(pdfLanguage('Polski'),'English');assert.equal(pdfLanguage('Français'),'Français');
});

// The dialogs that keep whole text blocks or write pairs with say()/translate().
test('every text of every dialog has an entry in all 13 tables with the same placeholders',()=>{
 const found=new Map();
 const add=(de,en,where)=>{if(!found.has(en))found.set(en,[de,where]);};
 const blockEnd=(s,i)=>{let d=0,q=null;for(let j=i;j<s.length;j++){const c=s[j];if(q){if(c==='\\')j++;else if(c===q)q=null;}else if('\'"`'.includes(c))q=c;else if(c==='{')d++;else if(c==='}'&&!--d)return j+1;}};
 const objectAfter=(s,mark)=>{const i=s.indexOf(mark);if(i<0)return null;const a=i+mark.length-1;return s.slice(a,blockEnd(s,a));};
 const walk=(de,en,where)=>{if(typeof en==='string')add(de,en,where);
  else if(typeof en==='function'){let n;const arg=()=>new Proxy({},{get:(_,k)=>k===Symbol.toPrimitive||k==='toString'?()=>'{'+(n++)+'}':arg()});
   n=0;const d=de(...Array.from({length:en.length},arg));n=0;const e=en(...Array.from({length:en.length},arg));add(d,e,where);}
  else if(en&&typeof en==='object')for(const k of Object.keys(en))walk(de?.[k],en[k],where);};
 const blocks={'activation-settings':'const words={','location-manager':'const COPY={','notification-settings':'const words={','profile-sharing':'const LANG={','tracker-settings':'const words={',index:'const COPY = Object.freeze({'};
 for(const file of fs.readdirSync(dir).filter(f=>f.endsWith('.js')&&f!=='i18n.js')){
  const name=file.slice(0,-3),s=fs.readFileSync(new URL(file,dir),'utf8');
  if(blocks[name]){const o=eval('('+objectAfter(s,blocks[name])+')');walk(o.de,o.en,name);}
  if(name==='location-overview'){const i=s.indexOf('localize(language,{')+'localize(language,'.length,j=blockEnd(s,i),k=s.indexOf('{',j);walk(eval('('+s.slice(i,j)+')'),eval('('+s.slice(k,blockEnd(s,k))+')'),name);}
  const L=`('(?:[^'\\\\]|\\\\.)*'|"(?:[^"\\\\]|\\\\.)*"|\`(?:[^\`\\\\]|\\\\.)*\`)`;
  for(const m of s.matchAll(new RegExp('(?:\\bsay\\(|\\btranslate\\([^\'"`\\n]*?(?:\\([^()]*\\)[^\'"`\\n]*?)?,\\s*)'+L+'\\s*,\\s*'+L+'\\)','g'))){
   const lit=v=>{if(v[0]==='`'){let n=0;return v.slice(1,-1).replace(/\$\{[^}]*\}/g,()=>'{'+(n++)+'}');}return eval(v);};
   add(lit(m[1]),lit(m[2]),name);}
  if(name==='location-manager')for(const m of s.matchAll(/\['[a-z_]+','([^']*)','([^']*)'/g))add(m[1],m[2],name);
  if(name==='tracker-filter')for(const m of s.matchAll(/^ \['\w+','([^']*)','([^']*)','([^']*)','([^']*)'\]/gm)){add(m[1],m[3],name);add(m[2],m[4],name);}
 }
 const source=fs.readFileSync(new URL('i18n.js',dir),'utf8');
 const keys=eval(source.slice(source.indexOf('const K=[')+8,source.indexOf('const T={')).trim().replace(/;$/,''));
 assert.ok(found.size>400,String(found.size));
 assert.deepEqual([...found.keys()].filter(en=>!keys.includes(en)),[]);
 const tables=eval('('+source.slice(source.indexOf('const T={')+8,source.indexOf('\n};',source.indexOf('const T={'))+2)+')');
 const marks=text=>(text.match(/\{\d\}/g)||[]).sort().join('');
 // 13 complete tables; the four dialects hold only their own wordings and otherwise show German.
 const complete=Object.entries(tables).filter(([,table])=>Array.isArray(table));
 assert.equal(complete.length,13);
 assert.deepEqual(Object.keys(tables).filter(code=>!Array.isArray(tables[code])).sort(),['bar','nds','swg','sxu']);
 for(const [code,table] of complete){
  assert.equal(table.length,keys.length,code);
  assert.deepEqual(keys.filter((key,i)=>!table[i]?.trim()||marks(table[i])!==marks(key)),[],code);
 }
});

test('the new-location window warns about equal names and coordinates in every language',async()=>{
 const {nameMatches,candidateMatches}=await import('../frontend/modules/monitored-areas/location-create.js');
 const places=[{name:'Garten  Haus',latitude:1,longitude:2},{summary:'Other',latitude:3,longitude:4}];
 assert.equal(nameMatches(places,' garten haus ').length,1);
 assert.equal(nameMatches(places,'Garten').length,0);
 assert.equal(candidateMatches(places,{latitude:3,longitude:4}).length,1);
 for(const language of ['Dansk','Ελληνικά','Suomi','Magyar'])
  for(const english of ['Existing entries with the same name','Saving requires explicit confirmation','Check preview'])
   assert.notEqual(translate(language,'x',english),english);
});
