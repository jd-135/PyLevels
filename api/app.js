import {db,fail,transaction} from '../server/db.js';
import {currentUser,requireUser,register,login,logout} from '../server/auth.js';
import {overview,checkLevel,getProblem,safeProblem,startAttempt,finishAttempt} from '../server/data.js';
import {runTestCases,publicResults} from '../server/grading.js';
import {rateLimit} from '../server/rateLimit.js';
import {isPassingScore} from '../server/assessmentPolicy.js';
import {startAssessment,getAssessment,saveAssessmentAnswer,submitAssessment,revealAssessmentHint} from '../server/assessment.js';
import {hintForLevel} from '../server/hints.js';
const codeValue=v=>{if(typeof v!=='string'||!v.trim()||v.length>100000)fail(400,'Provide code under 100,000 characters');return v};
export default async function handler(req,res){
 try{
  res.setHeader('Cache-Control','no-store');
  if(req.method!=='POST')fail(405,'Use POST');
  const origin=req.headers.origin;
  if(origin&&new URL(origin).host!==req.headers.host)fail(403,'Invalid origin');
  const b=req.body||{};
  // Anonymous session checks do not need a database connection.
  if(b.action!=='session'){
   if(['login','register'].includes(b.action))await rateLimit(req,res,'auth',20,900);
   else await rateLimit(req,res,'api',300,60);
  }
  let result;
  if(b.action==='session')result={user:await currentUser(req),demoAvailable:process.env.PYLEVELS_LOCAL==='true'&&!process.env.VERCEL};
  else if(b.action==='register')result={user:await register(b,res)};
  else if(b.action==='login')result={user:await login(b,res)};
  else if(b.action==='logout'){await logout(req,res);result={ok:true}}
  else{
   const u=await requireUser(req);
   switch(b.action){
    case 'assessmentStart':result={attempt:await startAssessment(u,b.levelId)};break;
    case 'assessmentGet':result=await getAssessment(u,b.id);break;
    case 'assessmentHint':result=await revealAssessmentHint(u,b.id,b.questionId);break;
    case 'practiceHint':{
     const p=await getProblem(u.id,b.id);
     result={hint:hintForLevel(p.level_id)};break
    }
    case 'assessmentDraft':await saveAssessmentAnswer(u,b.id,b.questionId,b.code);result={ok:true};break;
    case 'assessmentSubmit':result=await submitAssessment(u,b.id);break;
    case 'assessmentBank':{
     if(u.role!=='admin')fail(403,'Admin access required');
     const {rows}=await db().query('SELECT * FROM assessment_questions ORDER BY level_id,title');
     result={questions:rows};break
    }
    case 'assessmentQueue':{
     if(u.role!=='admin')fail(403,'Admin access required');
     const {rows}=await db().query(`SELECT a.id,a.level_id,u.name,u.email,
      json_agg(json_build_object('title',x.question_snapshot->>'title','statement',x.question_snapshot->>'statement','code',x.code,'position',x.position) ORDER BY x.position) AS answers
      FROM assessment_attempts a JOIN users u ON u.id=a.user_id
      JOIN assessment_answers x ON x.attempt_id=a.id JOIN assessment_questions q ON q.id=x.question_id
      WHERE a.status='pending' GROUP BY a.id,u.id ORDER BY a.submitted_at`);
     result={queue:rows};break
    }
    case 'assessmentReview':{
     if(u.role!=='admin')fail(403,'Admin access required');
     const score=Number(b.score);
     if(!Number.isInteger(score)||score<0||score>100||typeof b.feedback!=='string'||!b.feedback.trim())fail(400,'Provide a score from 0 to 100 and feedback');
     result=await transaction(async c=>{
      const {rows:[a]}=await c.query("SELECT * FROM assessment_attempts WHERE id=$1 FOR UPDATE",[b.id]);
      if(!a||a.status!=='pending')fail(409,'Submission is no longer pending');
      const {rows:[l]}=await c.query('SELECT reward FROM levels WHERE id=$1',[a.level_id]);
      const passed=isPassingScore(score);
      await c.query('UPDATE assessment_attempts SET status=$2,score=$3,feedback=$4,reviewer_id=$5 WHERE id=$1',[a.id,passed?'passed':'failed',score,b.feedback,u.id]);
      if(passed)await c.query('INSERT INTO progress(user_id,level_id,passed,points) VALUES($1,$2,true,$3) ON CONFLICT(user_id,level_id) DO NOTHING',[a.user_id,a.level_id,l.reward]);
      return {ok:true}
     });break
    }
    case 'assessmentSave':{
     if(u.role!=='admin')fail(403,'Admin access required');
     const p=b.question;
     if(!p||!Number.isInteger(p.level_id)||!['title','statement','input_format','output_format','constraints','difficulty','topic'].every(k=>typeof p[k]==='string'&&p[k].trim())||!Array.isArray(p.cases)||p.cases.length<3||!p.cases.every(c=>typeof c.stdin==='string'&&typeof c.stdout==='string'))fail(400,'Provide a complete question and at least three cases');
     const {randomUUID}=await import('node:crypto');
     const id=p.id||randomUUID();
     await db().query(`INSERT INTO assessment_questions(id,level_id,title,statement,input_format,output_format,constraints,difficulty,topic,cases,reference_code,active)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
      ON CONFLICT(id) DO UPDATE SET level_id=excluded.level_id,title=excluded.title,statement=excluded.statement,input_format=excluded.input_format,
      output_format=excluded.output_format,constraints=excluded.constraints,difficulty=excluded.difficulty,topic=excluded.topic,
      cases=excluded.cases,reference_code=excluded.reference_code,active=excluded.active`,
      [id,p.level_id,p.title,p.statement,p.input_format,p.output_format,p.constraints,p.difficulty,p.topic,JSON.stringify(p.cases),p.reference_code||'',p.active!==false]);
     result={ok:true};break
    }
    case 'overview':result=await overview(u);break;
    case 'level':{
     const level=await checkLevel(db(),u.id,b.id);
     const {rows}=await db().query('SELECT * FROM problems WHERE level_id=$1 ORDER BY id',[b.id]);
     result={level,problems:rows.map(safeProblem)};break
    }
    case 'problem':{
     const p=await getProblem(u.id,b.id);
     const {rows:[draft]}=await db().query('SELECT code FROM drafts WHERE user_id=$1 AND problem_id=$2',[u.id,b.id]);
     result={problem:safeProblem(p),draft:draft?.code||''};break
    }
    case 'draft':{
     await getProblem(u.id,b.id);
     if(typeof b.code!=='string'||b.code.length>100000)fail(400,'Draft too large');
     await db().query('INSERT INTO drafts(user_id,problem_id,code) VALUES($1,$2,$3) ON CONFLICT(user_id,problem_id) DO UPDATE SET code=excluded.code,updated_at=now()',[u.id,b.id,b.code]);
     result={ok:true};break
    }
    case 'practice':{
     const p=await getProblem(u.id,b.id);
     const results=await runTestCases(codeValue(b.code),p.cases);
     result={results:publicResults(results),solution:results.length&&results.every(r=>r.passed)?p.reference_code:null};break
    }
    case 'solution':{
     const p=await getProblem(u.id,b.id);
     const {rows:[progress]}=await db().query('SELECT passed FROM progress WHERE user_id=$1 AND level_id=$2',[u.id,p.level_id]);
     if(!progress?.passed)fail(403,'Pass the level to view this solution');
     result={solution:p.reference_code};break
    }
    case 'start':fail(410,'Start the new assessment from the level page');break;
    case 'attempt':{
     const {rows:[a]}=await db().query('SELECT * FROM attempts WHERE id=$1 AND user_id=$2',[b.id,u.id]);
     if(!a)fail(404,'Attempt not found');
     const {rows:[l]}=await db().query('SELECT minutes FROM levels WHERE id=$1',[a.level_id]);
     result={attempt:{...a,minutes:l.minutes}};break
    }
    case 'submit':{
     const code=codeValue(b.code);
     const a=await transaction(async c=>{
      const {rows:[a]}=await c.query('SELECT * FROM attempts WHERE id=$1 AND user_id=$2 FOR UPDATE',[b.id,u.id]);
      if(!a||a.status!=='active')fail(409,'Attempt is not active');
      const {rows:[l]}=await c.query('SELECT *,now() <= $2::timestamptz + minutes * interval \'1 minute\' AS in_time FROM levels WHERE id=$1',[a.level_id,a.started_at]);
      if(!l.in_time)fail(409,'Assessment time has expired');
      await c.query("UPDATE attempts SET code=$2,status=$3,submitted_at=now() WHERE id=$1",[a.id,code,l.assessment==='Manual Grading'?'pending':'grading']);
      return {...a,manual:l.assessment==='Manual Grading'}
     });
     if(a.manual){result={pending:true};break}
     try{
      const {rows:[p]}=await db().query('SELECT cases FROM problems WHERE id=$1',[a.problem_id]);
      const results=await runTestCases(code,p.cases);
      const score=Math.round(100*results.filter(r=>r.passed).length/results.length);
      const outcome=await transaction(c=>finishAttempt(c,a,score,'Automated grading'));
      result={...outcome,results:publicResults(results)}
     }catch(e){await db().query("UPDATE attempts SET status='active',submitted_at=NULL WHERE id=$1 AND status='grading'",[a.id]);throw e}
     break
    }
    case 'adminData':{
     if(!['faculty','admin'].includes(u.role))fail(403,'Staff access required');
     const [queue,students,levels,problems,access]=await Promise.all([
      db().query("SELECT a.*,u.name,u.email,p.title FROM attempts a JOIN users u ON u.id=a.user_id JOIN problems p ON p.id=a.problem_id WHERE a.status='pending' ORDER BY a.submitted_at"),
      db().query("SELECT u.id,u.name,u.email,COALESCE(sum(p.points),0)::int points,count(p.level_id)::int completed,(SELECT COALESCE(json_agg(json_build_object('level',a.level_id,'status',a.status,'score',a.score) ORDER BY a.started_at DESC),'[]') FROM attempts a WHERE a.user_id=u.id) attempts FROM users u LEFT JOIN progress p ON p.user_id=u.id WHERE u.role='student' GROUP BY u.id ORDER BY u.name"),
      db().query('SELECT * FROM levels ORDER BY id'),
      db().query('SELECT * FROM problems ORDER BY level_id,id'),
      u.role==='admin'?db().query('SELECT user_id,level_id FROM level_access') : Promise.resolve({rows:[]})
     ]);
     result={queue:queue.rows,students:students.rows,levels:levels.rows,canManage:u.role==='admin',problems:u.role==='admin'?problems.rows:[],access:access.rows};break
    }
    case 'setRelease':{
     if(u.role!=='admin')fail(403,'Admin access required');
     const {levelId,userId,enabled}=b;
     if(!Number.isInteger(levelId)||typeof enabled!=='boolean'||(userId!=null&&!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)))fail(400,'Invalid release settings');
     await transaction(async c=>{
      const {rows:[l]}=await c.query('SELECT id FROM levels WHERE id=$1 FOR UPDATE',[levelId]);
      if(!l)fail(404,'Level not found');
      if(userId!=null){
       const {rows:[student]}=await c.query("SELECT id FROM users WHERE id=$1 AND role='student'",[userId]);
       if(!student)fail(404,'Student not found');
       if(enabled)await c.query('INSERT INTO level_access(user_id,level_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[userId,levelId]);
       else await c.query('DELETE FROM level_access WHERE user_id=$1 AND level_id=$2',[userId,levelId]);
      }else await c.query('UPDATE levels SET released=$2 WHERE id=$1',[levelId,enabled]);
     });
     result={ok:true};break
    }
    case 'review':{
     if(!['faculty','admin'].includes(u.role))fail(403,'Staff access required');
     const score=Number(b.score);
     if(!Number.isInteger(score)||score<0||score>100||typeof b.feedback!=='string'||!b.feedback.trim())fail(400,'Provide a score from 0 to 100 and feedback');
     result=await transaction(async c=>{
      const {rows:[a]}=await c.query('SELECT * FROM attempts WHERE id=$1 FOR UPDATE',[b.id]);
      if(!a||a.status!=='pending')fail(409,'Submission is no longer pending');
      return finishAttempt(c,a,score,b.feedback,u.id)
     });break
    }
    case 'saveLevel':{
     if(u.role!=='admin')fail(403,'Admin access required');
     const l=b.level;
     if(!l||!Number.isInteger(l.id)||l.id<1||!l.title||!Array.isArray(l.topics)||!Array.isArray(l.lessons)||!Number.isInteger(l.reward)||l.reward<0||!Number.isInteger(l.max_attempts)||l.max_attempts<1||!Number.isInteger(l.minutes)||l.minutes<1||!['Programming','Manual Grading'].includes(l.assessment)||(l.prerequisite!=null&&(!Number.isInteger(l.prerequisite)||l.prerequisite>=l.id)))fail(400,'Invalid level');
     await db().query('INSERT INTO levels(id,title,topics,reward,prerequisite,assessment,max_attempts,minutes,lessons) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT(id) DO UPDATE SET title=excluded.title,topics=excluded.topics,reward=excluded.reward,prerequisite=excluded.prerequisite,assessment=excluded.assessment,max_attempts=excluded.max_attempts,minutes=excluded.minutes,lessons=excluded.lessons',[l.id,l.title,JSON.stringify(l.topics),l.reward,l.prerequisite,l.assessment,l.max_attempts,l.minutes,JSON.stringify(l.lessons)]);
     result={ok:true};break
    }
    case 'saveProblem':{
     if(u.role!=='admin')fail(403,'Admin access required');
     const p=b.problem;
     if(!p||!/^[-a-z0-9]+$/.test(p.id)||!Number.isInteger(p.level_id)||!['title','statement','input_format','output_format','constraints','difficulty','topic'].every(k=>typeof p[k]==='string'&&p[k].trim())||!Array.isArray(p.cases)||p.cases.length<1||!p.cases.every(c=>typeof c.stdin==='string'&&typeof c.stdout==='string'))fail(400,'Invalid problem or cases');
     await db().query('INSERT INTO problems(id,level_id,title,statement,input_format,output_format,constraints,difficulty,topic,cases,reference_code) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) ON CONFLICT(id) DO UPDATE SET level_id=excluded.level_id,title=excluded.title,statement=excluded.statement,input_format=excluded.input_format,output_format=excluded.output_format,constraints=excluded.constraints,difficulty=excluded.difficulty,topic=excluded.topic,cases=excluded.cases,reference_code=excluded.reference_code',[p.id,p.level_id,p.title,p.statement,p.input_format,p.output_format,p.constraints,p.difficulty,p.topic,JSON.stringify(p.cases),p.reference_code||'']);
     result={ok:true};break
    }
    case 'deleteProblem':{
     if(u.role!=='admin')fail(403,'Admin access required');
     await db().query('DELETE FROM problems WHERE id=$1',[b.id]);result={ok:true};break
    }
    case 'deleteLevel':{
     if(u.role!=='admin')fail(403,'Admin access required');
     await db().query('DELETE FROM levels WHERE id=$1',[b.id]);result={ok:true};break
    }
    default:fail(404,'Unknown action')
   }
  }
  return res.status(200).json(result)
 }catch(e){
  const status=e.status||((e.code==='23503')?409:500);
  if(status>=500)console.error(e);
  return res.status(status).json({error:status===500?'Server error. Check database configuration and logs.':e.message})
 }
}

