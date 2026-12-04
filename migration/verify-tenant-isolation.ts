import mysql from 'mysql2/promise';
import assert from 'node:assert/strict';
const env=(key:string)=>{const v=process.env[key];if(!v)throw new Error('Missing '+key);return v;};
const schema=(v:string)=>{if(!/^[A-Za-z0-9_]+$/.test(v))throw new Error('Invalid schema');return '\x60'+v+'\x60';};
if(process.env.ISOLATION_TEST_ONLY!=='true')throw new Error('Use dedicated synthetic test databases only');
const a=env('TEST_A_DB'),b=env('TEST_B_DB');
assert.notEqual(a,b);
async function check(label:string,own:string,other:string){
 const conn=await mysql.createConnection({host:env('TEST_DB_HOST'),port:Number(process.env.TEST_DB_PORT||3306),user:env('TEST_'+label+'_USER'),password:env('TEST_'+label+'_PASSWORD'),database:own,multipleStatements:false});
 try{
 await conn.query('SELECT id FROM '+schema(own)+'.migration_state LIMIT 1');
 const table=schema(other)+'.migration_state';
 for(const sql of ['SELECT id FROM '+table+' LIMIT 1','UPDATE '+table+' SET revision=revision WHERE 1=0','DELETE FROM '+table+' WHERE 1=0','INSERT INTO '+table+' (id,revision,payload) SELECT 1,0,JSON_OBJECT() WHERE 1=0']){
 await assert.rejects(()=>conn.query(sql),(e:unknown)=>['ER_TABLEACCESS_DENIED_ERROR','ER_DBACCESS_DENIED_ERROR','ER_COLUMNACCESS_DENIED_ERROR'].includes((e as {code?:string}).code||''),'Cross-tenant statement must be denied: '+sql);
 }
 }finally{await conn.end();}
}
await check('A',a,b);await check('B',b,a);
console.log('Database cross-tenant privilege checks passed');
