import compile from './compilerProxy.js';
export const trimTrailing=s=>String(s??'').replace(/\r\n/g,'\n').split('\n').map(l=>l.replace(/[\t ]+$/g,'')).join('\n').trimEnd();
let wandboxCompiler;
async function runAvailableWandbox(code,stdin){
 if(!wandboxCompiler){
  const list=await fetch('https://wandbox.org/api/list.json',{signal:AbortSignal.timeout(8000)});
  if(!list.ok)throw Error('Wandbox runtime list unavailable');
  const runtimes=await list.json();
  const names=runtimes.map(x=>x.name).filter(name=>/^cpython-3\.12\.\d+$/.test(name));
  names.sort((a,b)=>Number(b.split('.').pop())-Number(a.split('.').pop()));
  if(!names.length)throw Error('No Python 3.12 runtime available');
  wandboxCompiler=names[0];
 }
 const started=Date.now();
 const response=await fetch('https://wandbox.org/api/compile.json',{method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(8000),body:JSON.stringify({compiler:wandboxCompiler,code,stdin:stdin||''})});
 if(!response.ok){wandboxCompiler=undefined;throw Error('Wandbox HTTP '+response.status)}
 const data=await response.json();
 const exitCode=Number.parseInt(data.status??'0',10);
 const compileOutput=data.compiler_error||data.compiler_message||'';
 const stderr=data.program_error||'';
 const success=exitCode===0&&!compileOutput&&!stderr;
 return {success,statusType:success?'success':'runtime_error',statusText:success?'Success':'Runtime error',stdout:data.program_output||'',stderr,compileOutput,time:((Date.now()-started)/1000).toFixed(3)+'s',exitCode,provider:'Wandbox '+wandboxCompiler};
}
export async function executePython(code,stdin){
 let status=200;
 try{return await new Promise((resolve,reject)=>{
  const res={setHeader(){},status(n){status=n;return this},json(data){if(status>=500)reject(Object.assign(Error('Execution providers are unavailable. Please retry.'),{status:503}));else resolve(data)} ,end(){resolve({})}};
  Promise.resolve(compile({method:'POST',body:{language:'python',code,stdin}},res)).catch(reject)
 })}catch(e){
  try{return await runAvailableWandbox(code,stdin)}
  catch(fallbackError){
   console.warn('Wandbox fallback unavailable:',fallbackError?.message||'unknown error');
   throw Object.assign(Error('Execution providers are unavailable. Please retry.'),{status:503})
  }
 }
}
export async function runTestCases(code,testCases,execute=executePython){
 const results=[];
 for(const test of testCases){
  const r=await execute(code,test.stdin);
  const passed=!!r.success&&trimTrailing(r.stdout)===trimTrailing(test.stdout);
  results.push({passed,status:passed?'Passed':'Failed',expected:test.stdout,actual:r.stdout,runtime:r.time,stderr:r.stderr||r.compileOutput||'',hidden:!!test.hidden})
 }
 return results
}
export function publicResults(results){
 return results.map(r=>r.hidden?{hidden:true,status:r.status,passed:r.passed,runtime:r.runtime}:r)
}

