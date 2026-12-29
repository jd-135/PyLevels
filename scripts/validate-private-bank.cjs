const {spawnSync}=require('node:child_process');
const fs=require('node:fs');
const bank=JSON.parse(fs.readFileSync(process.argv[2]||0,'utf8'));
const python=process.env.PYLEVELS_PYTHON || 'python';
let failures=0;
for(const question of bank){
 for(const test of question.cases){
  const result=spawnSync(python,['-c',question.reference_code],{input:test.stdin+'\n',encoding:'utf8',timeout:5000});
  if(result.status!==0||result.stdout.replace(/\r\n/g,'\n').trimEnd()!==test.stdout.trimEnd()) failures++;
 }
}
console.log(JSON.stringify({questions:bank.length,cases:bank.reduce((n,q)=>n+q.cases.length,0),failures}));
if(failures)process.exit(1);
