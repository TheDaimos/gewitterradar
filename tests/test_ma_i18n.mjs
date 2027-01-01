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
