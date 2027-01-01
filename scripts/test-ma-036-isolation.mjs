// MA changes must not alter independent module behavior. Cache URLs and module
// metadata revisions are delivery identities, checked separately by the build.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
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
// MA-039 authorized functionality is locked by reviewed normalized file hashes.
// Compare the earlier body to the historical guard; never bless a newer HEAD as
// an operator-approved reference. New behavior has separate SQLite/browser gates.
const approved=JSON.parse(readFileSync(new URL('../tests/fixtures/ma039-reviewed-changes.json',import.meta.url),'utf8'));
const hash=text=>createHash('sha256').update(normalize(text)).digest('hex');
const approved40=JSON.parse(readFileSync(new URL('../tests/fixtures/ma040-reviewed-changes.json',import.meta.url),'utf8'));
const approved41=JSON.parse(readFileSync(new URL('../tests/fixtures/ma041-reviewed-changes.json',import.meta.url),'utf8'));
const approved43=JSON.parse(readFileSync(new URL('../tests/fixtures/ma043-reviewed-changes.json',import.meta.url),'utf8'));
// V4.14.46: operator-requested Moon silver glass designs; only the listed files and exact hashes are accepted.
const approved46=JSON.parse(readFileSync(new URL('../tests/fixtures/moon41446-reviewed-changes.json',import.meta.url),'utf8'));
// V4.14.47: operator-requested optional map engine; only the hooks in the listed files and exact hashes are accepted.
const approved47=JSON.parse(readFileSync(new URL('../tests/fixtures/pme41447-reviewed-changes.json',import.meta.url),'utf8'));
// V4.14.52: operator-requested Dynamic Lunar Engine in the Moon window; only the listed files and exact hashes are accepted.
const approved52=JSON.parse(readFileSync(new URL('../tests/fixtures/moon41452-reviewed-changes.json',import.meta.url),'utf8'));
// V4.14.54: operator-requested Premium Map Engine radar hand-off; only the listed files and exact hashes are accepted.
const approved54=JSON.parse(readFileSync(new URL('../tests/fixtures/radar41454-reviewed-changes.json',import.meta.url),'utf8'));
// V4.14.53: operator-requested radar mosaic fix (NASA granted fragments); only the listed file and exact hashes are accepted.
const approved53=JSON.parse(readFileSync(new URL('../tests/fixtures/radar41453-reviewed-changes.json',import.meta.url),'utf8'));
// Operator-approved Monitored Areas event capture (A1-A3): opt-in hooks only; exact hashes.
const approvedCapture=JSON.parse(readFileSync(new URL('../tests/fixtures/ma-capture-reviewed-changes.json',import.meta.url),'utf8'));
// Operator-approved Monitored Areas sessions (B1): schema V10 and migration guard; exact hashes.
const approvedSessions=JSON.parse(readFileSync(new URL('../tests/fixtures/ma-sessions-reviewed-changes.json',import.meta.url),'utf8'));
// Operator-tasked Monitored Areas B2 (notification settings, nothing sent); exact hashes.
const approvedNotify=JSON.parse(readFileSync(new URL('../tests/fixtures/ma-notify-settings-reviewed-changes.json',import.meta.url),'utf8'));
// Operator-tasked Monitored Areas B3 (push messages, off by default); exact hashes.
const approvedPush=JSON.parse(readFileSync(new URL('../tests/fixtures/ma-push-reviewed-changes.json',import.meta.url),'utf8'));
// Operator-released Monitored Areas repeat protection (V4.14.60); exact hashes.
const approvedRepeat=JSON.parse(readFileSync(new URL('../tests/fixtures/ma-repeat-reviewed-changes.json',import.meta.url),'utf8'));
// Operator-tasked Monitored Areas lightning journal (V4.14.74); exact hashes.
const approvedJournal=JSON.parse(readFileSync(new URL('../tests/fixtures/ma-journal-reviewed-changes.json',import.meta.url),'utf8'));
// V4.14.74: operator-requested GR choice lists and system-bar spacing; exact hashes.
const approvedSelect=JSON.parse(readFileSync(new URL('../tests/fixtures/gr-select41474-reviewed-changes.json',import.meta.url),'utf8'));
// Master order V: reviewed corrections on top of V4.14.77; exact hashes.
const approvedV=JSON.parse(readFileSync(new URL('../tests/fixtures/gr-master-v-reviewed-changes.json',import.meta.url),'utf8'));
const reviewed=(path,current)=>{
 const master=approvedV.files[path];if(master){const prior=git('show',approvedV.baseline+':'+path);assert.equal(hash(current),master.after,path+' GR-MASTER-V reviewed change');assert.equal(hash(prior),master.before,path+' GR-MASTER-V baseline');current=prior;}
 const select=approvedSelect.files[path];if(select){const prior=git('show',approvedSelect.baseline+':'+path);assert.equal(hash(current),select.after,path+' GR-SELECT-41474 reviewed change');assert.equal(hash(prior),select.before,path+' GR-SELECT-41474 baseline');current=prior;}
 const journal=approvedJournal.files[path];if(journal){const prior=git('show',approvedJournal.baseline+':'+path);assert.equal(hash(current),journal.after,path+' GR-MA-JOURNAL reviewed change');assert.equal(hash(prior),journal.before,path+' GR-MA-JOURNAL baseline');current=prior;}
 const repeat=approvedRepeat.files[path];if(repeat){const prior=git('show',approvedRepeat.baseline+':'+path);assert.equal(hash(current),repeat.after,path+' GR-MA-REPEAT reviewed change');assert.equal(hash(prior),repeat.before,path+' GR-MA-REPEAT baseline');current=prior;}
 const push=approvedPush.files[path];if(push){const prior=git('show',approvedPush.baseline+':'+path);assert.equal(hash(current),push.after,path+' GR-MA-PUSH reviewed change');assert.equal(hash(prior),push.before,path+' GR-MA-PUSH baseline');current=prior;}
 const notify=approvedNotify.files[path];if(notify){const prior=git('show',approvedNotify.baseline+':'+path);assert.equal(hash(current),notify.after,path+' GR-MA-NOTIFY reviewed change');assert.equal(hash(prior),notify.before,path+' GR-MA-NOTIFY baseline');current=prior;}
 const storm=approvedSessions.files[path];if(storm){const prior=git('show',approvedSessions.baseline+':'+path);assert.equal(hash(current),storm.after,path+' GR-MA-SESSIONS reviewed change');assert.equal(hash(prior),storm.before,path+' GR-MA-SESSIONS baseline');current=prior;}
 const capture=approvedCapture.files[path];if(capture){const prior=git('show',approvedCapture.baseline+':'+path);assert.equal(hash(current),capture.after,path+' GR-MA-CAPTURE reviewed change');assert.equal(hash(prior),capture.before,path+' GR-MA-CAPTURE baseline');current=prior;}
 const fix54=approved54.files[path];if(fix54){const prior=git('show',approved54.baseline+':'+path);assert.equal(hash(current),fix54.after,path+' GR-RADAR-41454 reviewed change');assert.equal(hash(prior),fix54.before,path+' GR-RADAR-41454 baseline');current=prior;}
 const fix53=approved53.files[path];if(fix53){const prior=git('show',approved53.baseline+':'+path);assert.equal(hash(current),fix53.after,path+' GR-RADAR-41453 reviewed change');assert.equal(hash(prior),fix53.before,path+' GR-RADAR-41453 baseline');current=prior;}
 const fix52=approved52.files[path];if(fix52){const prior=git('show',approved52.baseline+':'+path);assert.equal(hash(current),fix52.after,path+' GR-MOON-41452 reviewed change');assert.equal(hash(prior),fix52.before,path+' GR-MOON-41452 baseline');current=prior;}
 const fix47=approved47.files[path];if(fix47){const prior=git('show',approved47.baseline+':'+path);assert.equal(hash(current),fix47.after,path+' GR-PME-41447 reviewed change');assert.equal(hash(prior),fix47.before,path+' GR-PME-41447 baseline');current=prior;}
 const fix46=approved46.files[path];if(fix46){const prior=git('show',approved46.baseline+':'+path);assert.equal(hash(current),fix46.after,path+' GR-MOON-41446 reviewed change');assert.equal(hash(prior),fix46.before,path+' GR-MOON-41446 baseline');current=prior;}
 const fix43=approved43.files[path];if(fix43){const prior=git('show',approved43.baseline+':'+path);assert.equal(hash(current),fix43.after,path+' MA-043 reviewed change');assert.equal(hash(prior),fix43.before,path+' MA-043 baseline');current=prior;}

 const fix41=approved41.files[path];if(fix41){const prior=git('show',approved41.baseline+':'+path);assert.equal(hash(current),fix41.after,path+' MA-041 reviewed change');assert.equal(hash(prior),fix41.before,path+' MA-041 baseline');current=prior;}

 const fix=approved40.files[path];if(fix){const prior=git('show',approved40.baseline+':'+path);assert.equal(hash(current),fix.after,path+' MA-040 reviewed change');assert.equal(hash(prior),fix.before,path+' MA-040 baseline');current=prior;}

 const record=approved.files[path];if(!record)return current;
 const prior=git('show',approved.baseline+':'+path);
 assert.equal(hash(prior),record.before,path+' review baseline');
 assert.equal(hash(current),record.after,path+' unreviewed change outside the MA-039 implementation');
 return prior;
};
const files=git('ls-tree','-r','--name-only',base,'frontend/modules').trim().split('\n');
let checked=0;
for(const path of files){
 if(path.startsWith('frontend/modules/monitored-areas/'))continue;
 assert.equal(normalize(reviewed(path,readFileSync(path,'utf8'))),normalize(git('show',base+':'+path)),path+' independent behavior changed');
 checked++;
}
for(const dir of ['custom_components/gewitterradar/monitored_areas','custom_components/gewitterradar/settings_vault.py']){
 for(const path of git('ls-tree','-r','--name-only',base,dir).trim().split('\n')){
  assert.equal(reviewed(path,readFileSync(path,'utf8')).replace(/\r\n/g,'\n'),git('show',base+':'+path).replace(/\r\n/g,'\n'),path+' persistence or permission contract changed');checked++;
 }
}
for(const path of ['custom_components/gewitterradar/__init__.py','custom_components/gewitterradar/vault_schema.py'])reviewed(path,readFileSync(path,'utf8'));
for(const path of Object.keys(approved43.files))reviewed(path,readFileSync(path,'utf8'));
console.log('PASS MA-036/039/043 isolation:',checked,'independent frontend/backend files identical after delivery identity normalization');
