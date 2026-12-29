import compile from './compilerProxy.js';
export const trimTrailing=s=>String(s??'').replace(/\r\n/g,'\n').split('\n').map(l=>l.replace(/[\t ]+$/g,'')).join('\n').trimEnd();
export async function executePython(code,stdin){
 let status=200;
 return await new Promise((resolve,reject)=>{
  const res={setHeader(){},status(n){status=n;return this},json(data){if(status>=500)reject(Object.assign(Error('Execution providers are unavailable. Please retry.'),{status:503}));else resolve(data)} ,end(){resolve({})}};
  Promise.resolve(compile({method:'POST',body:{language:'python',code,stdin}},res)).catch(reject)
 })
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

