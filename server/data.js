import {db,fail,transaction} from './db.js';
import {isPassingScore} from './assessmentPolicy.js';
export async function overview(user){
 await db().query("UPDATE attempts a SET status='expired' FROM levels l WHERE a.level_id=l.id AND a.user_id=$1 AND a.status='active' AND a.started_at + l.minutes * interval '1 minute' < now()",[user.id]);
 await db().query("UPDATE assessment_attempts SET status='expired' WHERE user_id=$1 AND status='active' AND started_at + interval '60 minutes' < now()",[user.id]);
 const [levels,progress,attempts,board,access]=await Promise.all([
 db().query('SELECT * FROM levels ORDER BY id'),
 db().query('SELECT * FROM progress WHERE user_id=$1',[user.id]),
 db().query("SELECT id,level_id,problem_id,status,score,feedback,started_at,submitted_at,'legacy' AS kind FROM attempts WHERE user_id=$1 UNION ALL SELECT id,level_id,NULL AS problem_id,status,score,feedback,started_at,submitted_at,'assessment' AS kind FROM assessment_attempts WHERE user_id=$1 ORDER BY started_at DESC",[user.id]),
 db().query("SELECT u.name,COALESCE(sum(p.points),0)::int AS points FROM users u LEFT JOIN progress p ON p.user_id=u.id WHERE u.role='student' GROUP BY u.id ORDER BY points DESC,u.name LIMIT 10"),
 db().query('SELECT level_id FROM level_access WHERE user_id=$1',[user.id])
 ]);
 return {levels:levels.rows,progress:progress.rows,attempts:attempts.rows,leaderboard:board.rows,isAdmin:user.role==='admin',releasedLevels:access.rows.map(r=>r.level_id)}
}
export async function checkLevel(client,userId,id){
 const {rows:[level]}=await client.query("SELECT l.*, (u.role='admin' OR (u.role='student' AND (l.released OR EXISTS(SELECT 1 FROM level_access a WHERE a.level_id=l.id AND a.user_id=u.id)))) AS override_access FROM levels l JOIN users u ON u.id=$2 WHERE l.id=$1",[id,userId]);
 if(!level)fail(404,'Level not found');
 if(level.prerequisite&&!level.override_access){
  const {rows:[p]}=await client.query('SELECT passed FROM progress WHERE user_id=$1 AND level_id=$2',[userId,level.prerequisite]);
  if(!p?.passed)fail(403,'Complete the previous level first')
 }
 return level
}
export async function getProblem(userId,id){
 const {rows:[p]}=await db().query('SELECT * FROM problems WHERE id=$1',[id]);
 if(!p)fail(404,'Problem not found');await checkLevel(db(),userId,p.level_id);return p
}
export function safeProblem(p){
 const {reference_code,cases,...rest}=p;
 return {...rest,cases:cases.filter(c=>!c.hidden),hidden_count:cases.filter(c=>c.hidden).length}
}
export async function startAttempt(user,id,problemId){
 return transaction(async c=>{
  await c.query('SELECT id FROM users WHERE id=$1 FOR UPDATE',[user.id]);
  const level=await checkLevel(c,user.id,id);
  const {rows:[p]}=await c.query('SELECT level_id FROM problems WHERE id=$1',[problemId]);
  if(p?.level_id!==Number(id))fail(400,'Choose a problem from this level');
  const {rows:[progress]}=await c.query('SELECT passed FROM progress WHERE user_id=$1 AND level_id=$2',[user.id,id]);
  if(progress?.passed)fail(409,'Level already completed');
  await c.query("UPDATE attempts SET status='expired' WHERE user_id=$1 AND level_id=$2 AND status='active' AND started_at < now()-($3 * interval '1 minute')",[user.id,id,level.minutes]);
  const {rows:[count]}=await c.query('SELECT count(*)::int AS n FROM attempts WHERE user_id=$1 AND level_id=$2',[user.id,id]);
  const {rows:[active]}=await c.query("SELECT id FROM attempts WHERE user_id=$1 AND level_id=$2 AND status IN ('active','grading','pending')",[user.id,id]);
  if(active)fail(409,'An assessment is already active or awaiting grading');
  if(count.n>=level.max_attempts)fail(409,'No attempts remaining');
  const {randomUUID}=await import('node:crypto');
  const {rows:[attempt]}=await c.query("INSERT INTO attempts(id,user_id,level_id,problem_id,code,status) VALUES($1,$2,$3,$4,'','active') RETURNING *",[randomUUID(),user.id,id,problemId]);
  return {...attempt,minutes:level.minutes}
 })
}
export async function finishAttempt(c,attempt,score,feedback,reviewer=null){
 const {rows:[level]}=await c.query('SELECT reward FROM levels WHERE id=$1',[attempt.level_id]);
 const passed=isPassingScore(score);
 await c.query("UPDATE attempts SET status=$2,score=$3,feedback=$4,reviewer_id=$5,submitted_at=now() WHERE id=$1",[attempt.id,passed?'passed':'failed',score,feedback,reviewer]);
 if(passed)await c.query('INSERT INTO progress(user_id,level_id,passed,points) VALUES($1,$2,true,$3) ON CONFLICT(user_id,level_id) DO NOTHING',[attempt.user_id,attempt.level_id,level.reward]);
 return {passed,score,points:passed?level.reward:0}
}

