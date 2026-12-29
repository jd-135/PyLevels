import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname,basename} from 'node:path';
import {spawn,execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const dir=await mkdtemp(join(tmpdir(),'pylevels-smoke-'));
const env={...process.env,PYLEVELS_LOCAL:'true',PYLEVELS_DATA_DIR:dir};
delete env.DATABASE_URL;delete env.VERCEL;
let child;
try{
 execFileSync(process.execPath,['scripts/seed.js'],{env,stdio:'inherit'});
 child=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','5199','--strictPort'],{env,stdio:'pipe'});
 let ready=false;
 for(let i=0;i<80;i++){
  if(child.exitCode!==null)throw Error('Vite stopped');
  try{const r=await fetch('http://127.0.0.1:5199/');if(r.ok){ready=true;break}}catch{}
  await new Promise(r=>setTimeout(r,250))
 }
 assert.ok(ready,'Vite did not start');
 const call=async(action,data={},cookie='')=>{
  const r=await fetch('http://127.0.0.1:5199/api/app',{method:'POST',headers:{'content-type':'application/json',cookie},body:JSON.stringify({action,...data})});
  return {status:r.status,body:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]||cookie}
 };
 const reg=await call('register',{name:'Smoke Student',email:'smoke@example.test',password:'password123'});
 assert.equal(reg.status,200);
 const overview=await call('overview',{},reg.cookie);
 assert.equal(overview.body.levels.length,6);
 const level=await call('level',{id:1},reg.cookie);
 assert.equal(level.body.problems.length,11);
 assert.equal(level.body.problems[0].reference_code,undefined);
 const html=await fetch('http://127.0.0.1:5199/src/main.jsx');assert.equal(html.status,200);
 console.log('HTTP smoke test passed')
}finally{
 if(child&&child.exitCode===null){const done=new Promise(r=>child.once('exit',r));child.kill();await done}
 if(dirname(dir)===tmpdir()&&basename(dir).startsWith('pylevels-smoke-'))await rm(dir,{recursive:true,force:true,maxRetries:5,retryDelay:300})
}

