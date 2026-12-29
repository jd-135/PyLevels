// Validation accepts a private JSON file. Question contents never enter Git.
const {spawnSync}=require('node:child_process');
const fs=require('node:fs');
const bank=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const python=process.env.PYLEVELS_PYTHON||'python';
const counts=Array(6).fill(0);
let failures=0;
for(const q of bank){
 counts[q.level_id-1]++;
 if(!q.reference_code||!q.title||!q.statement||q.cases.length<4)failures++;
 for(const test of q.cases){
  const r=spawnSync(python,['-c',q.reference_code],{input:test.stdin+'\n',encoding:'utf8',timeout:5000});
  if(r.status!==0||r.stdout.replace(/\r\n/g,'\n').trimEnd()!==test.stdout.trimEnd())failures++;
 }
}
console.log(JSON.stringify({counts,failures}));
if(counts.some(n=>n<20)||failures)process.exit(1);
