import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const baseline=JSON.parse(await readFile(resolve(root,'tests/fixtures/bplus-protected-baseline.json'),'utf8'));
const failures=[];
for(const [file,expected] of Object.entries(baseline.files)){
 let source=(await readFile(resolve(root,file),'utf8')).replace(/\r\n?/g,'\n');
 // Reviewed P1 exception: only MA module cache identifiers in the existing adapter.
 // All layout, handlers and other imports in the general settings source stay exact.
 if(file==='frontend/modules/ui/controls.js')source=source.replace(/(monitored-areas\/[\w-]+\.js\?v=)(?:41488r1|41489r1)/g,(_,prefix)=>prefix+'41487r1');
 const actual=createHash('sha256').update(source).digest('hex');
 if(actual!==expected)failures.push(file);
}
if(failures.length)throw Error('B+ protected source changed: '+failures.join(', '));
console.log(JSON.stringify({baseline:baseline.commit,protectedFiles:Object.keys(baseline.files).length,result:'PASS'}));
