import {readFile} from 'node:fs/promises';
import {db,transaction} from '../server/db.js';
import {levels} from '../server/curriculum.js';
import {lessonDescription} from '../server/lessons.js';
import {problems} from '../server/problems.js';
import {challenges} from '../server/challenges.js';
import {advanced} from '../server/advanced.js';
try{
 await db().query(await readFile(new URL('../server/schema.sql',import.meta.url),'utf8'));
 await db().query(await readFile(new URL('../server/assessment-schema.sql',import.meta.url),'utf8'));
 await transaction(async c=>{
  for(const l of levels){
   l.lessons=l.lessons.map(x=>({...x,body:lessonDescription(x.title)}));
   await c.query('INSERT INTO levels(id,title,topics,reward,prerequisite,assessment,max_attempts,minutes,lessons) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT(id) DO NOTHING',[l.id,l.title,JSON.stringify(l.topics),l.reward,l.prerequisite,l.assessment,l.max_attempts,l.minutes,JSON.stringify(l.lessons)])
  }
  for(const p of [...problems,...challenges,...advanced])
   await c.query('INSERT INTO problems(id,level_id,title,statement,input_format,output_format,constraints,difficulty,topic,cases,reference_code) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) ON CONFLICT(id) DO NOTHING',[p.id,p.level_id,p.title,p.statement,p.input_format,p.output_format,p.constraints,p.difficulty,p.topic,JSON.stringify(p.cases),p.reference_code])
 });
 console.log('Seeded '+levels.length+' levels and '+(problems.length+challenges.length+advanced.length)+' problems')
}finally{await db().end()}

