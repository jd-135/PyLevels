import {spawn,execFileSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
if(!process.env.DATABASE_URL){
 process.env.PYLEVELS_LOCAL='true';
 execFileSync(process.execPath,['scripts/seed.js'],{stdio:'inherit',env:process.env});
 const {db}=await import('../server/db.js');
 const {hashPassword,verifyPassword}=await import('../server/auth.js');
 const {randomBytes}=await import('node:crypto');
 for(const email of ['admin@local.test','faculty@local.test']){
  const {rows:[u]}=await db().query('SELECT id,password_hash,role FROM users WHERE email=$1',[email]);
  if(u&&await verifyPassword('pylevels123',u.password_hash)){
   const password=randomBytes(24).toString('base64url');
   await db().query('UPDATE users SET password_hash=$2 WHERE id=$1',[u.id,await hashPassword(password)]);
   await db().query('DELETE FROM sessions WHERE user_id=$1',[u.id]);
   if(u.role==='admin')console.log('Local admin: '+email+' | New password: '+password);
  }
 }
 for(const [email,name,role] of [['student@local.test','Alex Morgan','student']]){
  await db().query('INSERT INTO users(id,email,name,role,password_hash) VALUES($1,$2,$3,$4,$5) ON CONFLICT(email) DO NOTHING',[randomUUID(),email,name,role,await hashPassword('pylevels123')])
 }
 await db().end();
 console.log('Local database ready. Demo accounts use password pylevels123.');
}
const child=spawn(process.execPath,['node_modules/next/dist/bin/next','dev','--hostname','127.0.0.1',...process.argv.slice(2)],{stdio:'inherit',env:process.env});
child.on('exit',n=>process.exit(n??0));

