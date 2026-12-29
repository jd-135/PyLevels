import {randomBytes,scrypt as rawScrypt,timingSafeEqual,randomUUID,createHash} from 'node:crypto';
import {promisify} from 'node:util';
import {db,fail} from './db.js';
const scrypt=promisify(rawScrypt);
export async function hashPassword(password){
 const salt=randomBytes(16).toString('hex');
 const key=await scrypt(password,salt,64);return salt+':'+key.toString('hex')
}
export async function verifyPassword(password,stored){
 const [salt,hex]=stored.split(':');if(!salt||!hex)return false;
 const key=await scrypt(password,salt,64), expected=Buffer.from(hex,'hex');
 return key.length===expected.length&&timingSafeEqual(key,expected)
}
const digest=t=>createHash('sha256').update(t).digest('hex');
export async function newSession(userId,res){
 const token=randomBytes(32).toString('hex');
 await db().query("INSERT INTO sessions(id,user_id,expires_at) VALUES($1,$2,now()+interval '7 days')",[digest(token),userId]);
 res.setHeader('Set-Cookie','py_session='+token+'; HttpOnly; SameSite=Lax; Path=/; Max-Age=604800'+(process.env.NODE_ENV==='production'?'; Secure':''))
}
export async function currentUser(req){
 const token=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('py_session='))?.slice(11);
 if(!token||!/^[a-f0-9]{64}$/.test(token))return null;
 const {rows}=await db().query('SELECT u.id,u.name,u.email,u.role FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.id=$1 AND s.expires_at>now()',[digest(token)]);
 return rows[0]||null
}
export async function requireUser(req,roles){
 const u=await currentUser(req);if(!u)fail(401,'Please sign in');
 if(roles&&!roles.includes(u.role))fail(403,'Access denied');return u
}
export async function register(body,res){
 const {name,email,password,role='student',invite}=body;
 if(typeof name!=='string'||!name.trim()||name.length>80||typeof email!=='string'||!/^\S+@\S+\.\S+$/.test(email)||typeof password!=='string'||password.length<8||password.length>128)fail(400,'Provide a name, valid email and password of 8–128 characters');
 if(!['student','faculty','admin'].includes(role))fail(400,'Invalid role');
 if(role!=='student'){
  const secret=role==='admin'?process.env.ADMIN_INVITE_CODE:process.env.FACULTY_INVITE_CODE;
  if(!secret||typeof invite!=='string'||digest(invite)!==digest(secret))fail(403,'A valid staff invitation is required')
 }
 const id=randomUUID(),hash=await hashPassword(password);
 try{await db().query('INSERT INTO users(id,name,email,password_hash,role) VALUES($1,$2,$3,$4,$5)',[id,name.trim(),email.trim().toLowerCase(),hash,role])}
 catch(e){if(e.code==='23505')fail(409,'Email already registered');throw e}
 await newSession(id,res);return {id,name:name.trim(),email:email.trim().toLowerCase(),role}
}
export async function login(body,res){
 if(typeof body.email!=='string'||typeof body.password!=='string'||body.password.length>128)fail(400,'Invalid credentials');
 const {rows}=await db().query('SELECT * FROM users WHERE email=$1',[body.email.trim().toLowerCase()]);
 const u=rows[0];if(!u||!await verifyPassword(body.password,u.password_hash))fail(401,'Invalid credentials');
 await newSession(u.id,res);return {id:u.id,name:u.name,email:u.email,role:u.role}
}
export async function logout(req,res){
 const token=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('py_session='))?.slice(11);
 if(token)await db().query('DELETE FROM sessions WHERE id=$1',[digest(token)]);
 res.setHeader('Set-Cookie','py_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0'+(process.env.NODE_ENV==='production'?'; Secure':''))
}

