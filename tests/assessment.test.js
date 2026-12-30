import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {isPassingScore} from '../server/assessmentPolicy.js';

test('pass boundary is 90 percent',()=>{
 assert.equal(isPassingScore(89),false);
 assert.equal(isPassingScore(89.99),false);
 assert.equal(isPassingScore(90),true);
 assert.equal(isPassingScore(100),true);
});

test('assessment selects two private questions and isolates student access',async()=>{
 process.env.PYLEVELS_LOCAL='true';
 process.env.PYLEVELS_DATA_DIR='memory';
 const {db}=await import('../server/db.js');
 const {startAssessment,getAssessment,saveAssessmentAnswer,submitAssessment,revealAssessmentHint}=await import('../server/assessment.js');
 const d=db();
 try{
  await d.query(await readFile(new URL('../server/schema.sql',import.meta.url),'utf8'));
  await d.query(await readFile(new URL('../server/assessment-schema.sql',import.meta.url),'utf8'));
  const user={id:randomUUID()},other={id:randomUUID()};
  for(const u of [user,other])await d.query("INSERT INTO users(id,email,name,password_hash,role) VALUES($1,$2,'Student','hash','student')",[u.id,u.id+'@example.com']);
  await d.query("INSERT INTO levels(id,title,topics,reward,assessment) VALUES(1,'Level','[]',100,'Programming')");
  await assert.rejects(startAssessment(user,1),/not available/);
  for(let i=0;i<20;i++)await d.query(`INSERT INTO assessment_questions
   (id,level_id,title,statement,input_format,output_format,constraints,difficulty,topic,cases)
   VALUES($1,1,$2,'Statement','input','output','range','Easy','topic',$3)`,
   [randomUUID(),'Question '+i,JSON.stringify([{stdin:'public',stdout:'ok'},{stdin:'secret',stdout:'secret',hidden:true}])]);
  const started=await startAssessment(user,1);
  const view=await getAssessment(user,started.id);
  assert.equal(view.questions.length,2);
  assert.notEqual(view.questions[0].id,view.questions[1].id);
  assert.equal(view.questions[0].cases.length,1);
  const hint=await revealAssessmentHint(user,started.id,view.questions[0].id);
  assert.ok(hint.hint);
  assert.equal((await getAssessment(user,started.id)).attempt.hint_question_id,view.questions[0].id);
  assert.equal((await revealAssessmentHint(user,started.id,view.questions[0].id)).hint,hint.hint);
  await assert.rejects(revealAssessmentHint(user,started.id,view.questions[1].id),/already been used/);
  await assert.rejects(revealAssessmentHint(other,started.id,view.questions[0].id),/unavailable/);
  await d.query("UPDATE assessment_questions SET statement='Changed after start' WHERE id=$1",[view.questions[0].id]);
  assert.equal((await getAssessment(user,started.id)).questions[0].statement,'Statement');
  await assert.rejects(getAssessment(other,started.id),/not found/);
  await assert.rejects(saveAssessmentAnswer(other,started.id,view.questions[0].id,'print(1)'),/unavailable/);
  await saveAssessmentAnswer(user,started.id,view.questions[0].id,'print(1)');
  assert.equal((await getAssessment(user,started.id)).questions[0].code,'print(1)');
  await assert.rejects(submitAssessment(user,started.id),/both questions/);
  await saveAssessmentAnswer(user,started.id,view.questions[1].id,'print(1)');
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async(_,opts)=>({ok:true,json:async()=>({status:{id:3},stdout:JSON.parse(opts.body).stdin==='public'?'ok':'secret'})});
  try{
   const result=await submitAssessment(user,started.id);
   assert.equal(result.score,100);
   assert.equal(result.passed,true);
   assert.equal(result.points,100);
   assert.equal(result.results.length,2);
   assert.equal(result.results[0].cases[1].expected,undefined);
   await assert.rejects(submitAssessment(user,started.id),/unavailable/);
  }finally{globalThis.fetch=originalFetch}
  const progress=await d.query('SELECT points FROM progress WHERE user_id=$1 AND level_id=1',[user.id]);
  assert.equal(progress.rows[0].points,100);
  await d.query("INSERT INTO levels(id,title,topics,reward,assessment) VALUES(2,'Manual','[]',200,'Manual Grading')");
  for(let i=0;i<20;i++)await d.query(`INSERT INTO assessment_questions
   (id,level_id,title,statement,input_format,output_format,constraints,difficulty,topic,cases)
   VALUES($1,2,$2,'Statement','input','output','range','Easy','topic',$3)`,
   [randomUUID(),'Manual '+i,JSON.stringify([{stdin:'a',stdout:'a'}])]);
  const manual=await startAssessment(other,2);
  const manualView=await getAssessment(other,manual.id);
  for(const question of manualView.questions)await saveAssessmentAnswer(other,manual.id,question.id,'print(1)');
  assert.equal((await submitAssessment(other,manual.id)).pending,true);
  assert.equal((await getAssessment(other,manual.id)).attempt.status,'pending');
  assert.equal((await getAssessment(other,manual.id)).questions.length,0);
  assert.equal((await d.query('SELECT count(*)::int n FROM progress WHERE user_id=$1 AND level_id=2',[other.id])).rows[0].n,0);
  const admin={id:randomUUID()};
  await d.query("INSERT INTO users(id,email,name,password_hash,role) VALUES($1,$2,'Admin','hash','admin')",[admin.id,admin.id+'@example.com']);
  const {newSession}=await import('../server/auth.js');
  const {default:handler}=await import('../api/app.js');
  let cookie='';
  await newSession(admin.id,{setHeader(_name,value){cookie=value.split(';')[0]}});
  let response,status=200;
  const res={setHeader(){},status(n){status=n;return this},json(body){response=body}};
  await handler({method:'POST',headers:{cookie},body:{action:'assessmentQueue'}},res);
  assert.equal(status,200);
  assert.equal(response.queue.length,1);
  assert.equal(response.queue[0].answers.length,2);
  await handler({method:'POST',headers:{cookie},body:{action:'assessmentReview',id:manual.id,score:90,feedback:'Good work'}},res);
  assert.equal(response.ok,true);
  assert.equal((await d.query('SELECT points FROM progress WHERE user_id=$1 AND level_id=2',[other.id])).rows[0].points,200);
  status=200;
  await handler({method:'POST',headers:{cookie},body:{action:'assessmentReview',id:manual.id,score:90,feedback:'Duplicate'}},res);
  assert.equal(status,409);
  assert.equal((await d.query('SELECT points FROM progress WHERE user_id=$1 AND level_id=2',[other.id])).rows[0].points,200);
  const studentSession={value:''};
  await newSession(other.id,{setHeader(_name,value){studentSession.value=value.split(';')[0]}});
  status=200;
  await handler({method:'POST',headers:{cookie:studentSession.value},body:{action:'assessmentBank'}},res);
  assert.equal(status,403);
  status=200;
  await handler({method:'POST',headers:{cookie:studentSession.value},body:{action:'assessmentQueue'}},res);
  assert.equal(status,403);
  const outageUser={id:randomUUID()};
  await d.query("INSERT INTO users(id,email,name,password_hash,role) VALUES($1,$2,'Student','hash','student')",[outageUser.id,outageUser.id+'@example.com']);
  const outage=await startAssessment(outageUser,1);
  const outageView=await getAssessment(outageUser,outage.id);
  for(const question of outageView.questions)await saveAssessmentAnswer(outageUser,outage.id,question.id,'print(1)');
  const fetchBefore=globalThis.fetch;
  globalThis.fetch=async()=>({ok:false,status:500});
  try{await assert.rejects(submitAssessment(outageUser,outage.id),/unavailable/i)}finally{globalThis.fetch=fetchBefore}
  const restored=await getAssessment(outageUser,outage.id);
  assert.equal(restored.attempt.status,'active');
  assert.equal(restored.questions.length,2);
  assert.ok(new Date(restored.attempt.started_at)>=new Date(outageView.attempt.started_at));
 }finally{await d.end()}
});
