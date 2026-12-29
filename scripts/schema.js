import {readFile} from 'node:fs/promises';
import {db} from '../server/db.js';
try{await db().query(await readFile(new URL('../server/schema.sql',import.meta.url),'utf8'));console.log('Schema ready')}finally{await db().end()}

