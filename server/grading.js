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
 let response;
 for(let attempt=0;attempt<5;attempt++){
  response=await fetch('https://wandbox.org/api/compile.json',{method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(8000),body:JSON.stringify({compiler:wandboxCompiler,code,stdin:stdin||''})});
  if(response.status!==429||attempt===4)break;
  const retry=Number(response.headers?.get('retry-after'));
  await new Promise(resolve=>setTimeout(resolve,Math.min(10000,Math.max(1000,Number.isFinite(retry)&&retry>0?retry*1000:1000*2**attempt))));
 }
 if(!response.ok){wandboxCompiler=undefined;throw Error('Wandbox HTTP '+response.status)}
 const data=await response.json();
 const exitCode=Number.parseInt(data.status??'0',10);
 const compileOutput=data.compiler_error||data.compiler_message||'';
 const stderr=data.program_error||'';
 const success=exitCode===0&&!compileOutput&&!stderr;
 return {success,statusType:success?'success':'runtime_error',statusText:success?'Success':'Runtime error',stdout:data.program_output||'',stderr,compileOutput,time:((Date.now()-started)/1000).toFixed(3)+'s',exitCode,provider:'Wandbox '+wandboxCompiler};
}
export async function executePython(code,stdin){
 try{
  const headers={'Content-Type':'application/json','Accept':'application/json'};
  if(process.env.JUDGE0_API_KEY){headers['X-RapidAPI-Key']=process.env.JUDGE0_API_KEY;if(process.env.JUDGE0_API_HOST)headers['X-RapidAPI-Host']=process.env.JUDGE0_API_HOST}
  const languageId=Number(process.env.JUDGE0_LANGUAGE_ID||100);
  if(!Number.isSafeInteger(languageId)||languageId<1)throw Error('Invalid Judge0 language ID');
  const endpoint=process.env.JUDGE0_API_URL||'https://ce.judge0.com/submissions?base64_encoded=false&wait=true';
  const response=await fetch(endpoint,{method:'POST',headers,signal:AbortSignal.timeout(8000),body:JSON.stringify({source_code:code,language_id:languageId,stdin:stdin||''})});
  if(!response.ok)throw Error('Judge0 unavailable');
  let data=await response.json(),statusId=data?.status?.id||0;
  if(data.token&&(statusId===0||statusId===1||statusId===2)){
   if(!/^[A-Za-z0-9-]+$/.test(data.token))throw Error('Invalid Judge0 submission token');
   const resultUrl=new URL(endpoint);
   resultUrl.pathname=resultUrl.pathname.replace(/\/$/,'')+'/'+data.token;
   resultUrl.searchParams.delete('wait');
   resultUrl.searchParams.set('base64_encoded','false');
   for(let i=0;i<20;i++){
    await new Promise(resolve=>setTimeout(resolve,500));
    const result=await fetch(resultUrl,{headers,signal:AbortSignal.timeout(8000)});
    if(!result.ok)throw Error('Judge0 result unavailable');
    data=await result.json();statusId=data?.status?.id||0;
    if(statusId>2)break;
   }
  }
  if(statusId===0||statusId===1||statusId===2)throw Error('Judge0 did not complete');
  return {success:statusId===3,statusType:statusId===3?'success':statusId===6?'compilation_error':statusId===5?'time_limit':'runtime_error',statusText:data?.status?.description||'Completed',stdout:data.stdout||'',stderr:data.stderr||'',compileOutput:data.compile_output||'',time:data.time?Number(data.time).toFixed(3)+'s':null,exitCode:data.exit_code??(statusId===3?0:1),provider:'Judge0 Sandbox'}
 }catch(e){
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

