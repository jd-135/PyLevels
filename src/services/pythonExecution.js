import {runCode} from './compilerService';

// Keep the original compiler service intact. If its local and public cloud
// paths are unavailable, use the authenticated server's configured provider.
export async function runPython({code,stdin}){
 const result=await runCode({language:'python',code,stdin});
 if(result.statusType!=='error')return result;
 try{
  const response=await fetch('/api/compile',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({language:'python',code,stdin})});
  const payload=await response.json();
  if(response.ok)return payload;
  return {...result,stderr:payload.error||result.stderr}
 }catch{return result}
}
