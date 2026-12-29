import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname,basename} from 'node:path';
import {spawn,execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const dir=await mkdtemp(join(tmpdir(),'pylevels-smoke-'));
const env={...process.env,PYLEVELS_LOCAL:'true',PYLEVELS_DATA_DIR:dir};
delete env.DATABASE_URL;delete env.VERCEL;
let child;
try{
 execFileSync(process.execPath,['scripts/seed.js'],{env,stdio:'inherit'});
 process.env.PYLEVELS_LOCAL='true';process.env.PYLEVELS_DATA_DIR=dir;
 const {db}=await import('../server/db.js');
 const database=db();
 const {randomUUID}=await import('node:crypto');
 for(let i=0;i<20;i++)await database.query(`INSERT INTO assessment_questions
  (id,level_id,title,statement,input_format,output_format,constraints,difficulty,topic,cases)
  VALUES($1,1,$2,'Task','Input','Output','Bounds','Easy','Test',$3)`,
  [randomUUID(),'Private '+i,JSON.stringify([{stdin:'1',stdout:'1'},{stdin:'2',stdout:'2',hidden:true}])]);
 await database.end();
 child=spawn(process.execPath,['node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port','5199'],{env,stdio:'pipe'});
 let ready=false;
 for(let i=0;i<80;i++){
  if(child.exitCode!==null)throw Error('Next.js stopped');
  try{const r=await fetch('http://127.0.0.1:5199/');if(r.ok){ready=true;break}}catch{}
  await new Promise(r=>setTimeout(r,250))
 }
 assert.ok(ready,'Next.js did not start');
 const call=async(action,data={},cookie='')=>{
  const r=await fetch('http://127.0.0.1:5199/api/app',{method:'POST',headers:{'content-type':'application/json',cookie},body:JSON.stringify({action,...data})});
  return {status:r.status,body:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]||cookie}
 };
 const reg=await call('register',{name:'Smoke Student',email:'smoke@example.test',password:'password123'});
 assert.equal(reg.status,200);
 const overview=await call('overview',{},reg.cookie);
 assert.equal(overview.body.levels.length,6);
 const level=await call('level',{id:1},reg.cookie);
 assert.equal(level.body.problems.length,11);
 assert.equal(level.body.problems[0].reference_code,undefined);
 assert.ok(!JSON.stringify(level.body).includes('Private '));
 assert.equal((await call('assessmentBank',{},reg.cookie)).status,403);
 const started=await call('assessmentStart',{levelId:1},reg.cookie);
 assert.equal(started.status,200);
 const assessment=await call('assessmentGet',{id:started.body.attempt.id},reg.cookie);
 assert.equal(assessment.body.questions.length,2);
 assert.equal(assessment.body.questions[0].cases.length,1);
 assert.notEqual(assessment.body.questions[0].id,assessment.body.questions[1].id);
 assert.equal((await call('assessmentSubmit',{id:started.body.attempt.id},reg.cookie)).status,400);
 const html=await fetch('http://127.0.0.1:5199/');assert.equal(html.status,200);
 console.log('HTTP smoke test passed')
}finally{
 if(child&&child.exitCode===null){const done=new Promise(r=>child.once('exit',r));child.kill();await done}
 if(dirname(dir)===tmpdir()&&basename(dir).startsWith('pylevels-smoke-'))await rm(dir,{recursive:true,force:true,maxRetries:5,retryDelay:300})
}

