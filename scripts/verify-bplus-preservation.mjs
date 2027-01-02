import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const baseline=JSON.parse(await readFile(resolve(root,'tests/fixtures/bplus-protected-baseline.json'),'utf8'));
const failures=[];
for(const [file,expected] of Object.entries(baseline.files)){
 const actual=createHash('sha256').update(await readFile(resolve(root,file))).digest('hex');
 if(actual!==expected)failures.push(file);
}
if(failures.length)throw Error('B+ protected source changed: '+failures.join(', '));
console.log(JSON.stringify({baseline:baseline.commit,protectedFiles:Object.keys(baseline.files).length,result:'PASS'}));
