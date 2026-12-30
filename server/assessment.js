import {randomUUID,randomInt} from 'node:crypto';
import {db,fail,transaction} from './db.js';
import {checkLevel} from './data.js';
import {runTestCases,publicResults} from './grading.js';
import {isPassingScore} from './assessmentPolicy.js';
import {hintForLevel} from './hints.js';

export async function startAssessment(user,levelId){
 return transaction(async c=>{
  await c.query('SELECT id FROM users WHERE id=$1 FOR UPDATE',[user.id]);
  const level=await checkLevel(c,user.id,levelId);
  const {rows:[passed]}=await c.query('SELECT passed FROM progress WHERE user_id=$1 AND level_id=$2',[user.id,levelId]);
  if(passed?.passed)fail(409,'Level already completed');
  await c.query("UPDATE assessment_attempts SET status='expired' WHERE user_id=$1 AND level_id=$2 AND status='active' AND started_at + interval '60 minutes' < now()",[user.id,levelId]);
  await c.query("UPDATE attempts SET status='expired' WHERE user_id=$1 AND level_id=$2 AND status='active' AND started_at + ($3 * interval '1 minute') < now()",[user.id,levelId,level.minutes]);
  const {rows:[count]}=await c.query("SELECT count(*)::int n, count(*) FILTER (WHERE status IN ('active','grading','pending'))::int busy FROM assessment_attempts WHERE user_id=$1 AND level_id=$2",[user.id,levelId]);
  const {rows:[legacy]}=await c.query("SELECT count(*)::int n, count(*) FILTER (WHERE status IN ('active','grading','pending'))::int busy FROM attempts WHERE user_id=$1 AND level_id=$2",[user.id,levelId]);
  if(legacy.busy)fail(409,'A previous assessment is active or awaiting grading');
  if(count.busy)fail(409,'An assessment is already active or awaiting grading');
  if(count.n+legacy.n>=level.max_attempts)fail(409,'No attempts remaining');
  const {rows:bank}=await c.query('SELECT * FROM assessment_questions WHERE level_id=$1 AND active=true',[levelId]);
  if(bank.length<20)fail(503,'Assessment is not available yet');
  for(let i=0;i<2;i++){const j=i+randomInt(bank.length-i);[bank[i],bank[j]]=[bank[j],bank[i]]}
  const id=randomUUID();
  await c.query('INSERT INTO assessment_attempts(id,user_id,level_id) VALUES($1,$2,$3)',[id,user.id,levelId]);
  for(let i=0;i<2;i++)await c.query('INSERT INTO assessment_answers(attempt_id,question_id,position,question_snapshot) VALUES($1,$2,$3,$4)',[id,bank[i].id,i+1,JSON.stringify(bank[i])]);
  return {id,level_id:Number(levelId),minutes:60}
 })
}
export async function getAssessment(user,id){
 await db().query("UPDATE assessment_attempts SET status='expired' WHERE id=$1 AND user_id=$2 AND status='active' AND started_at+interval '60 minutes'<now()",[id,user.id]);
 const {rows:[attempt]}=await db().query("SELECT id,level_id,status,started_at,score,feedback,hint_question_id FROM assessment_attempts WHERE id=$1 AND user_id=$2",[id,user.id]);
 if(!attempt)fail(404,'Assessment not found');
 if(attempt.status!=='active')return {attempt,questions:[]};
 const {rows}=await db().query('SELECT question_snapshot,position,code FROM assessment_answers WHERE attempt_id=$1 ORDER BY position',[id]);
 return {attempt:{...attempt,minutes:60},hint:attempt.hint_question_id?hintForLevel(attempt.level_id):null,questions:rows.map(({question_snapshot:q,position,code})=>({id:q.id,title:q.title,statement:q.statement,input_format:q.input_format,output_format:q.output_format,constraints:q.constraints,difficulty:q.difficulty,topic:q.topic,position,code,cases:q.cases.filter(c=>!c.hidden)}))}
}
export async function revealAssessmentHint(user,id,questionId){
 return transaction(async c=>{
  const {rows:[a]}=await c.query("SELECT level_id,hint_question_id FROM assessment_attempts WHERE id=$1 AND user_id=$2 AND status='active' AND started_at+interval '60 minutes'>=now() FOR UPDATE",[id,user.id]);
  if(!a)fail(409,'Assessment is unavailable or expired');
  const {rows:[q]}=await c.query('SELECT question_id FROM assessment_answers WHERE attempt_id=$1 AND question_id=$2',[id,questionId]);
  if(!q)fail(404,'Assessment question not found');
  if(a.hint_question_id&&a.hint_question_id!==questionId)fail(409,'Your one hint has already been used on the other question');
  if(!a.hint_question_id)await c.query('UPDATE assessment_attempts SET hint_question_id=$2 WHERE id=$1',[id,questionId]);
  return {hint:hintForLevel(a.level_id),questionId}
 })
}
export async function saveAssessmentAnswer(user,id,questionId,code){
 if(typeof code!=='string'||code.length>100000)fail(400,'Draft too large');
 await transaction(async c=>{
  const {rows:[attempt]}=await c.query(`SELECT id FROM assessment_attempts
   WHERE id=$1 AND user_id=$2 AND status='active' AND started_at+interval '60 minutes'>=now() FOR UPDATE`,[id,user.id]);
  if(!attempt)fail(409,'Assessment is unavailable or expired');
  const {rowCount}=await c.query('UPDATE assessment_answers SET code=$3 WHERE attempt_id=$1 AND question_id=$2',[id,questionId,code]);
  if(!rowCount)fail(404,'Assessment question not found');
 });
}
export async function submitAssessment(user,id){
 const data=await transaction(async c=>{
  const {rows:[a]}=await c.query(`SELECT a.*,l.assessment,
   a.started_at+interval '60 minutes'>=now() AS in_time FROM assessment_attempts a
   JOIN levels l ON l.id=a.level_id WHERE a.id=$1 AND a.user_id=$2 FOR UPDATE OF a`,[id,user.id]);
  if(!a||a.status!=='active'||!a.in_time)fail(409,'Assessment is unavailable or expired');
  const {rows:answers}=await c.query('SELECT * FROM assessment_answers WHERE attempt_id=$1 ORDER BY position',[id]);
  if(answers.length!==2||answers.some(x=>!x.code.trim()))fail(400,'Provide an answer to both questions');
  await c.query('UPDATE assessment_attempts SET status=$2,submitted_at=now() WHERE id=$1',[id,a.assessment==='Manual Grading'?'pending':'grading']);
  return {a,answers}
 });
 if(data.a.assessment==='Manual Grading')return {pending:true};
 try{
  const results=[];
  for(const answer of data.answers){
   const cases=await runTestCases(answer.code,answer.question_snapshot.cases);
   results.push({position:answer.position,score:100*cases.filter(x=>x.passed).length/cases.length,cases:publicResults(cases)});
  }
  const rawScore=results.reduce((sum,r)=>sum+r.score,0)/2;
  const score=Math.floor(rawScore*100)/100;
  const passed=isPassingScore(rawScore);
  const outcome=await transaction(async c=>{
   const {rows:[l]}=await c.query('SELECT reward FROM levels WHERE id=$1',[data.a.level_id]);
   await c.query('UPDATE assessment_attempts SET status=$2,score=$3,feedback=$4 WHERE id=$1',[id,passed?'passed':'failed',score,'Automated grading']);
   let points=0;
   if(passed){
    const inserted=await c.query('INSERT INTO progress(user_id,level_id,passed,points) VALUES($1,$2,true,$3) ON CONFLICT(user_id,level_id) DO NOTHING RETURNING points',[user.id,data.a.level_id,l.reward]);
    points=inserted.rows[0]?.points||0
   }
   return {passed,score,points}
  });
  return {...outcome,results}
 }catch(e){
  // Time spent waiting for an unavailable provider must not consume the student's assessment time.
  await db().query("UPDATE assessment_attempts SET started_at=started_at+(now()-submitted_at),status='active',submitted_at=NULL WHERE id=$1 AND status='grading'",[id]);
  throw e
 }
}
