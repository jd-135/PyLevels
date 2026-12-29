import pg from 'pg';
const {Pool}=pg;
let pool;
export function db(){
 if(process.env.PYLEVELS_LOCAL==='true'&&!process.env.VERCEL)return localDb();
 if(!process.env.DATABASE_URL) throw Object.assign(Error('DATABASE_URL is not configured'),{status:503});
 return pool ||= new Pool({connectionString:process.env.DATABASE_URL,max:3,ssl:process.env.DB_SSL==='false'?false:{rejectUnauthorized:false}});
}
let local;
function localDb(){
 return local ||= createLocal();
}
function createLocal(){
 let engine,tail=Promise.resolve();
 const init=()=>engine ||= import('@electric-sql/pglite').then(({PGlite})=>new PGlite(process.env.PYLEVELS_DATA_DIR==='memory'?undefined:(process.env.PYLEVELS_DATA_DIR||'.pylevels-db')));
 const enqueue=fn=>{const next=tail.then(fn);tail=next.catch(()=>{});return next};
 const queryDirect=async(sql,args=[])=>{
  const pg=await init();
  if(!args.length&&sql.includes(';')){const r=await pg.exec(sql);return r.at(-1)||{rows:[]}}
  return pg.query(sql,args)
 };
 return {
  query:(sql,args)=>enqueue(()=>queryDirect(sql,args)),
  async connect(){
   let release,ready;
   const started=new Promise(r=>ready=r);
   const hold=new Promise(r=>release=r);
   enqueue(async()=>{ready();await hold});
   await started;
   return {query:queryDirect,release}
  },
  async end(){await tail;if(engine)await (await engine).close()}
 }
}
export async function transaction(fn){
 const c=await db().connect();
 try{await c.query('BEGIN');const result=await fn(c);await c.query('COMMIT');return result}
 catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}
}
export function fail(status,message){throw Object.assign(Error(message),{status})}

