// MA changes must not alter independent module behavior. Cache URLs and module
// metadata revisions are delivery identities, checked separately by the build.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
const base='bfd0aef81ca4d71e51aaa96a791c37988a098152';
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:20*1024*1024});
const normalize=source=>source.replace(/\r\n/g,'\n').replace(/\?v=[\w.-]+/g,'?v=DELIVERY')
 // Explicit operator-approved MA-037 presentation changes only. Preserve all
 // handlers, lifecycle, permissions and weather logic in the comparison.
 .replace(/gewitterradar-(?:about-close-premium\.webp|close-round-gold-hires\.png)/g,'APPROVED_CLOSE_ASSET')
 .replace(/^  const ABOUT_CLOSE_IMAGE = [^\n]+;$/gm,'  const ABOUT_CLOSE_IMAGE = APPROVED_ROUND_CLOSE;')
 .replace(/      \/\* MA-037 HEADER START \*\/[\s\S]*?      \/\* MA-037 HEADER END \*\/\n/,'')
 // Only the operator-requested close-control CSS is exempted here.
 .replace(/\n\/\* GR-038 CLOSE START \*\/[\s\S]*?\/\* GR-038 CLOSE END \*\/\n/g,'')
 .replace(/^export const FRAMELESS_CLOSE_STYLES=.*;\n/gm,'')
 .replace(/style\.textContent\+=FRAMELESS_CLOSE_STYLES;/g,'')
 .replace(/((?:export\s+)?const\s+MODULE_META\s*=\s*Object\.freeze\(\{[\s\S]*?\b["']?version["']?\s*:\s*["'])[^"']+(["'])/, '$1DELIVERY$2');
const files=git('ls-tree','-r','--name-only',base,'frontend/modules').trim().split('\n');
let checked=0;
for(const path of files){
 if(path.startsWith('frontend/modules/monitored-areas/'))continue;
 assert.equal(normalize(readFileSync(path,'utf8')),normalize(git('show',base+':'+path)),path+' independent behavior changed');
 checked++;
}
for(const dir of ['custom_components/gewitterradar/monitored_areas','custom_components/gewitterradar/settings_vault.py']){
 for(const path of git('ls-tree','-r','--name-only',base,dir).trim().split('\n')){
  assert.equal(readFileSync(path,'utf8').replace(/\r\n/g,'\n'),git('show',base+':'+path).replace(/\r\n/g,'\n'),path+' persistence or permission contract changed');checked++;
 }
}
console.log('PASS MA-036 isolation:',checked,'independent frontend/backend files identical after delivery identity normalization');
