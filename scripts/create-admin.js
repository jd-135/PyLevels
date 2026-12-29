import {randomUUID,randomBytes} from 'node:crypto';
import {db,transaction} from '../server/db.js';
import {hashPassword} from '../server/auth.js';
const emails=[...new Set((process.env.ADMIN_EMAILS||process.env.ADMIN_EMAIL||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean))];
if(!emails.length||emails.length>2||emails.some(email=>!/^\S+@\S+\.\S+$/.test(email)))throw Error('Set ADMIN_EMAIL or ADMIN_EMAILS to at most two intended administrator emails');
const password=process.env.ADMIN_PASSWORD||randomBytes(24).toString('base64url');
if(password.length<16||password.length>128)throw Error('Use a password of 16–128 characters');
try{
 await transaction(async c=>{
  await c.query('SELECT pg_advisory_xact_lock(72918341)');
  const {rows}=await c.query("SELECT id FROM users WHERE role='admin'");
  const existing=await c.query('SELECT id,email,role FROM users WHERE email=ANY($1::text[])',[emails]);
  const existingAdmins=existing.rows.filter(u=>u.role==='admin').length;
  if(rows.length+emails.length-existingAdmins>2)throw Error('This deployment permits at most two administrators');
  for(const email of emails){
   const account=existing.rows.find(u=>u.email===email);
   const hash=await hashPassword(password);
   if(account){
    await c.query("UPDATE users SET role='admin',password_hash=$2 WHERE id=$1",[account.id,hash]);
    await c.query('DELETE FROM sessions WHERE user_id=$1',[account.id]);
   }else await c.query("INSERT INTO users(id,email,name,password_hash,role) VALUES($1,$2,$3,$4,'admin')",[randomUUID(),email,'Administrator',hash]);
  }
 });
 console.log('Admin created for '+emails.join(', '));
 if(!process.env.ADMIN_PASSWORD)console.log('Save this password securely now: '+password);
}finally{await db().end()}
