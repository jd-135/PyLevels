import {createHash} from 'node:crypto';
import {db,fail} from './db.js';
export async function rateLimit(req,res,group,limit,seconds){
 const ip=String(req.headers['x-real-ip']||req.headers['x-forwarded-for']||req.socket?.remoteAddress||'unknown').split(',')[0].trim();
 const bucket=createHash('sha256').update(group+':'+ip).digest('hex');
 const {rows:[r]}=await db().query(`INSERT INTO rate_limits(bucket,hits,expires_at) VALUES($1,1,now()+($2 * interval '1 second'))
 ON CONFLICT(bucket) DO UPDATE SET hits=CASE WHEN rate_limits.expires_at<=now() THEN 1 ELSE rate_limits.hits+1 END,
 expires_at=CASE WHEN rate_limits.expires_at<=now() THEN excluded.expires_at ELSE rate_limits.expires_at END
 RETURNING hits,extract(epoch from expires_at-now())::int AS retry`,[bucket,seconds]);
 res.setHeader('X-RateLimit-Limit',String(limit));
 if(r.hits>limit){res.setHeader('Retry-After',String(Math.max(1,r.retry)));fail(429,'Too many requests. Please try again later.')}
}
