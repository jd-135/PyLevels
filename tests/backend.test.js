import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {levels} from '../server/curriculum.js';
import {problems} from '../server/problems.js';
import {challenges} from '../server/challenges.js';
import {runTestCases,publicResults,executePython,executeInVercelSandbox} from '../server/grading.js';
test('Vercel runner isolates execution and stops the sandbox',async()=>{
 let options,files,stopped=false;
 const sandbox={writeFiles:async f=>{files=f},runCommand:async()=>({exitCode:0,stdout:async()=>JSON.stringify({exitCode:0,timedOut:false,stdout:'42\n',stderr:''})}),stop:async()=>{stopped=true}};
 const result=await executeInVercelSandbox('print(42)','',async o=>{options=o;return sandbox});
 assert.equal(options.networkPolicy,'deny-all');assert.equal(options.persistent,false);
 assert.ok(files.some(f=>f.path==='/tmp/pylevels-student.py'));assert.equal(result.stdout,'42\n');assert.equal(result.success,true);assert.equal(stopped,true);
});
test('Vercel runner stops the sandbox when execution fails',async()=>{
 let stopped=false;
 const sandbox={writeFiles:async()=>{},runCommand:async()=>{throw Error('unavailable')},stop:async()=>{stopped=true}};
 await assert.rejects(executeInVercelSandbox('','',async()=>sandbox),{status:503});
 assert.equal(stopped,true);
});
test('seed has complete curriculum and reference solutions',()=>{
 assert.equal(levels.length,6);assert.equal(problems.filter(p=>p.level_id===1).length,10);
 for(const l of levels){const ps=[...problems,...challenges].filter(p=>p.level_id===l.id);assert.ok(ps.length>=7);for(const p of ps){assert.ok(p.reference_code);assert.ok(p.cases.length>=3);assert.ok(p.statement&&p.constraints&&p.input_format&&p.output_format)}}
});
test('grading is sequential, trims trailing whitespace, protects hidden cases',async()=>{
 let active=0,max=0;
 const results=await runTestCases('code',[{stdin:'1',stdout:'1'},{stdin:'2',stdout:'2',hidden:true}],async(_,stdin)=>{
  active++;max=Math.max(max,active);await new Promise(r=>setTimeout(r,5));active--;return {success:true,stdout:stdin+'  \n',time:'0.01s',stderr:''}
 });
 assert.equal(max,1);assert.ok(results.every(r=>r.passed));assert.equal(publicResults(results)[1].expected,undefined)
});
test('grading uses an available Python 3.12 runtime if upstream providers fail',async()=>{
 const original=globalThis.fetch;
 let attempts=0;
 globalThis.fetch=async(url,options)=>{
  if(String(url).includes('/list.json'))return {ok:true,json:async()=>[{name:'cpython-3.12.7'},{name:'cpython-3.12.16'},{name:'cpython-3.13.1'}]};
  if(String(url).includes('wandbox')&&JSON.parse(options.body).compiler==='cpython-3.12.16'){
   attempts++;
   if(attempts===1)return {ok:false,status:429,headers:{get:()=>null}};
   return {ok:true,status:200,json:async()=>({status:'0',program_output:'42\n'})}
  }
  return {ok:false,status:500};
 };
 try{
  const result=await executePython('print(42)','');
  assert.equal(result.success,true);
  assert.equal(result.stdout,'42\n');
  assert.match(result.provider,/cpython-3\.12\.16/);
  assert.equal(attempts,2);
 }finally{globalThis.fetch=original}
});
test('grading uses the configured Judge0 Python language ID',async()=>{
 const original=globalThis.fetch,previous=process.env.JUDGE0_LANGUAGE_ID;
 process.env.JUDGE0_LANGUAGE_ID='71';
 let languageId;
 globalThis.fetch=async(_url,options)=>{
  languageId=JSON.parse(options.body).language_id;
  return {ok:true,json:async()=>({status:{id:3},stdout:'ok\n'})}
 };
 try{
  const result=await executePython('print("ok")','');
  assert.equal(result.success,true);
  assert.equal(languageId,71);
 }finally{
  globalThis.fetch=original;
  if(previous===undefined)delete process.env.JUDGE0_LANGUAGE_ID;
  else process.env.JUDGE0_LANGUAGE_ID=previous;
 }
});
test('grading polls asynchronous Judge0 submissions until completed',async()=>{
 const original=globalThis.fetch;
 let polls=0,polledUrl='';
 globalThis.fetch=async(url,options)=>{
  if(options.method==='POST')return {ok:true,json:async()=>({token:'test-token'})};
  polledUrl=String(url);
  polls++;
  return {ok:true,json:async()=>polls===1?{status:{id:2}}:{status:{id:3,description:'Accepted'},stdout:'ok\n'}};
 };
 try{
  const result=await executePython('print("ok")','');
  assert.equal(result.success,true);
  assert.equal(result.stdout,'ok\n');
  assert.equal(polls,2);
  assert.match(polledUrl,/\/submissions\/test-token\?/);
  assert.doesNotMatch(polledUrl,/wait=/);
 }finally{globalThis.fetch=original}
});
test('full local authentication, progression and review flow',async()=>{
 process.env.PYLEVELS_LOCAL='true';process.env.PYLEVELS_DATA_DIR='memory';
 const {db}=await import('../server/db.js');
 const {default:handler}=await import('../api/app.js');
 const sql=await readFile(new URL('../server/schema.sql',import.meta.url),'utf8');
 const database=db();await database.query(sql);
 await database.query(await readFile(new URL('../server/assessment-schema.sql',import.meta.url),'utf8'));
 try{
  await database.query("INSERT INTO levels(id,title,topics,reward,prerequisite,assessment,lessons) VALUES (1,'One','[]',150,null,'Programming','[]'),(2,'Two','[]',300,1,'Manual Grading','[]')");
  await database.query("INSERT INTO problems(id,level_id,title,statement,input_format,output_format,constraints,difficulty,topic,cases,reference_code) VALUES ('p1',1,'One','Task','N','N','1 ≤ N','Easy','Variables',$1,'print(1)'),('p2',2,'Two','Task','N','N','1 ≤ N','Easy','Exceptions',$1,'print(1)')",[JSON.stringify([{stdin:'1',stdout:'1',hidden:false},{stdin:'2',stdout:'2',hidden:true}])]);
  async function call(action,body={},cookie=''){
   let status=200,result,headers={};const res={setHeader(k,v){headers[k]=v},status(n){status=n;return this},json(v){result=v}};
   await handler({method:'POST',headers:{cookie},body:{action,...body}},res);
   return {status,result,cookie:headers['Set-Cookie']?.split(';')[0]||cookie}
  }
  let reg=await call('register',{name:'Student',email:'student@example.test',password:'password123'});
  assert.equal(reg.status,200);const cookie=reg.cookie;
  const {default:compileHandler}=await import('../api/compile.js');
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async()=>({ok:true,json:async()=>({status:{id:3},stdout:'ok\n'})});
  try{
   let status=200,body;const res={setHeader(){},status(n){status=n;return this},json(x){body=x;return this}};
   await compileHandler({method:'POST',headers:{cookie},body:{language:'python',code:'print("ok")',stdin:''}},res);
   assert.equal(status,200);assert.equal(body.stdout,'ok\n');
  }finally{globalThis.fetch=originalFetch}
  assert.equal((await call('level',{id:2},cookie)).status,403);
  const {hashPassword:hashAdmin}=await import('../server/auth.js');
  const {randomUUID:uuid}=await import('node:crypto');
  await database.query("INSERT INTO users(id,name,email,password_hash,role) VALUES($1,'Admin','admin@example.test',$2,'admin')",[uuid(),await hashAdmin('password123')]);
  const admin=await call('login',{email:'admin@example.test',password:'password123'});
  const studentId=reg.result.user.id;
  assert.equal((await call('level',{id:2},admin.cookie)).status,200);
  assert.equal((await call('setRelease',{levelId:2,enabled:true},cookie)).status,403);
  assert.equal((await call('setRelease',{levelId:2,userId:studentId,enabled:true},admin.cookie)).status,200);
  assert.equal((await call('level',{id:2},cookie)).status,200);
  await call('setRelease',{levelId:2,userId:studentId,enabled:false},admin.cookie);
  assert.equal((await call('level',{id:2},cookie)).status,403);
  await call('setRelease',{levelId:2,enabled:true},admin.cookie);
  assert.equal((await call('level',{id:2},cookie)).status,200);
  await call('setRelease',{levelId:2,enabled:false},admin.cookie);
  assert.equal((await call('start',{levelId:1,problemId:'p1'},cookie)).status,410);
  const {startAttempt}=await import('../server/data.js');
  const start={result:{attempt:await startAttempt(reg.result.user,1,'p1')}};
  const oldFetch=globalThis.fetch;
  globalThis.fetch=async(_,opts)=>{const b=JSON.parse(opts.body);return {ok:true,json:async()=>({status:{id:3},stdout:b.stdin,time:'0.01'})}};
  let graded;try{graded=await call('submit',{id:start.result.attempt.id,code:'print(input())'},cookie)}finally{globalThis.fetch=oldFetch}
  assert.equal(graded.result.passed,true);assert.equal(graded.result.points,150);
  assert.equal(graded.result.results[1].actual,undefined);
  assert.equal((await call('level',{id:2},cookie)).status,200);
  const second={result:{attempt:await startAttempt(reg.result.user,2,'p2')}};
  assert.equal((await call('submit',{id:second.result.attempt.id,code:'print(1)'},cookie)).result.pending,true);
  assert.equal((await call('adminData',{},cookie)).status,403);
  assert.equal((await call('register',{name:'Admin',email:'admin@example.test',password:'password123',role:'admin'})).status,403);
  const {hashPassword}=await import('../server/auth.js');
  const {randomUUID}=await import('node:crypto');
  await database.query("INSERT INTO users(id,name,email,password_hash,role) VALUES($1,'Faculty','faculty@example.test',$2,'faculty')",[randomUUID(),await hashPassword('password123')]);
  const staff=await call('login',{email:'faculty@example.test',password:'password123'});
  const review=await call('review',{id:second.result.attempt.id,score:90,feedback:'Good'},staff.cookie);
  assert.equal(review.result.points,300);
  assert.equal((await call('review',{id:second.result.attempt.id,score:90,feedback:'Again'},staff.cookie)).status,409);
 }finally{await database.end()}
});

