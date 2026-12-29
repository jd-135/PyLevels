import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';
if(!process.env.VERCEL&&!process.env.DATABASE_URL)process.env.PYLEVELS_LOCAL='true';
export default defineConfig({plugins:[react(),tailwind(),{name:'local-api',configureServer(server){server.middlewares.use(async(req,res,next)=>{if(!req.url.startsWith('/api/'))return next();try{let body='';for await(const chunk of req){body+=chunk;if(body.length>1000000)throw Error('Request too large')}req.body=body?JSON.parse(body):{};res.status=n=>{res.statusCode=n;return res};res.json=x=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(x))};let mod=await import(req.url.startsWith('/api/compile')?'./api/compile.js':'./api/app.js');await mod.default(req,res)}catch(e){res.statusCode=500;res.end(JSON.stringify({error:e.message}))}})}}]});

