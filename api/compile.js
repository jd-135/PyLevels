import compile from '../server/compilerProxy.js';
import {requireUser} from '../server/auth.js';
import {rateLimit} from '../server/rateLimit.js';
export default async function handler(req,res){
 try{
  if(req.method==='OPTIONS')return res.status(204).end();
  if(req.method!=='POST')return res.status(405).json({error:'Use POST'});
  await rateLimit(req,res,'compile',30,60);
  await requireUser(req);
  if(req.body?.language!=='python'||typeof req.body?.code!=='string'||req.body.code.length>100000)return res.status(400).json({error:'Provide Python code under 100,000 characters'});
  return await compile(req,res)
 }catch(e){return res.status(e.status||500).json({error:e.status?e.message:'Execution unavailable'})}
}
