import {spawn,execFileSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
if(!process.env.DATABASE_URL){
 process.env.PYLEVELS_LOCAL='true';
 execFileSync(process.execPath,['scripts/seed.js'],{stdio:'inherit',env:process.env});
 const {db}=await import('../server/db.js');
 const {hashPassword}=await import('../server/auth.js');
 for(const [email,name,role] of [['student@local.test','Alex Morgan','student'],['faculty@local.test','Local Faculty','faculty'],['admin@local.test','Local Admin','admin']]){
  await db().query('INSERT INTO users(id,email,name,role,password_hash) VALUES($1,$2,$3,$4,$5) ON CONFLICT(email) DO NOTHING',[randomUUID(),email,name,role,await hashPassword('pylevels123')])
 }
 await db().end();
 console.log('Local database ready. Demo accounts use password pylevels123.');
}
const child=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1',...process.argv.slice(2)],{stdio:'inherit',env:process.env});
child.on('exit',n=>process.exit(n??0));

