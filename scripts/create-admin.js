import {randomUUID,randomBytes} from 'node:crypto';
import {db,transaction} from '../server/db.js';
import {hashPassword} from '../server/auth.js';
const email=process.env.ADMIN_EMAIL?.trim().toLowerCase();
if(!email||!/^\S+@\S+\.\S+$/.test(email))throw Error('Set ADMIN_EMAIL to the intended administrator email');
const password=process.env.ADMIN_PASSWORD||randomBytes(24).toString('base64url');
if(password.length<16||password.length>128)throw Error('Use a password of 16–128 characters');
try{
 await transaction(async c=>{
  await c.query('SELECT pg_advisory_xact_lock(72918341)');
  const {rows}=await c.query("SELECT id FROM users WHERE role='admin'");
  if(rows.length)throw Error('An administrator already exists. Use your database administrator to manage recovery.');
  await c.query("INSERT INTO users(id,email,name,password_hash,role) VALUES($1,$2,$3,$4,'admin')",[randomUUID(),email,'Administrator',await hashPassword(password)]);
 });
 console.log('Admin created for '+email);
 if(!process.env.ADMIN_PASSWORD)console.log('Save this password securely now: '+password);
}finally{await db().end()}
