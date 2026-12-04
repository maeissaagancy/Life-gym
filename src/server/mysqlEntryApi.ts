import type { IncomingMessage, ServerResponse } from 'node:http';
import type { RowDataPacket } from 'mysql2/promise';
import { database } from './mysql.ts';
import { sessionIdentity, sameOrigin } from './mysqlAuth.ts';
import { MysqlGymEntryStore } from './mysqlGymEntry.ts';
import { issueGymEntry, redeemGymEntry } from './gymEntry.ts';
import { hasStaffPermission, type LifeGymDatabaseState } from '../lib/domainEngine.ts';
export async function mysqlEntryApi(req:IncomingMessage,res:ServerResponse,next:()=>void){
 const path=(req.url||'').split('?')[0];
 if(!path.startsWith('/api/gym-entry/'))return next();
 const reply=(status:number,data:unknown)=>{res.statusCode=status;res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store');res.end(JSON.stringify(data));};
 if(process.env.GYM_ENTRY_ENABLED!=='true')return reply(503,{error:'Gym entry disabled'});
 if(!['/api/gym-entry/issue','/api/gym-entry/redeem','/api/gym-entry/records'].includes(path))return reply(404,{error:'Not found'});
 if(req.method!==(path.endsWith('/records')?'GET':'POST'))return reply(405,{error:'Method not allowed'});
 if(req.method==='POST'&&!sameOrigin(req))return reply(403,{error:'Origin rejected'});
 try{
 const actor=await sessionIdentity(req);
 if(!actor)return reply(401,{error:'Authentication required'});
 const store=new MysqlGymEntryStore();
 if(path.endsWith('/issue')){
 if(actor.kind!=='member')return reply(403,{error:'Member required'});
 return reply(200,await issueGymEntry(store,{...actor,canRecordAttendance:false}));
 }
 if(actor.kind!=='staff')return reply(403,{error:'Staff required'});
 const [rows]=await database().query<RowDataPacket[]>('SELECT payload FROM migration_state WHERE id=1');
 if(!rows.length)return reply(503,{error:'State unavailable'});
 const state:LifeGymDatabaseState=typeof rows[0].payload==='string'?JSON.parse(rows[0].payload):rows[0].payload;
 const staff=state.staffProfiles.find(s=>s.uid===actor.uid);
 if(!staff?.active||!hasStaffPermission(staff.roleCode,'record_attendance'))return reply(403,{error:'Permission required'});
 if(path.endsWith('/records')){
 const [records]=await database().query<RowDataPacket[]>('SELECT digest AS id,uid,membership_id AS membershipId,staff_uid AS staffUid,entered_at AS enteredAt FROM gym_entry_records ORDER BY entered_at DESC LIMIT 100');
 return reply(200,{ok:true,records});
 }
 let raw='';
 for await(const chunk of req){raw+=chunk.toString();if(raw.length>1024)return reply(413,{error:'Payload too large'});}
 let body;try{body=JSON.parse(raw);}catch{return reply(400,{error:'Invalid JSON'});}
 if(typeof body?.code!=='string')return reply(400,{error:'Invalid code'});
 return reply(200,{ok:true,entry:await redeemGymEntry(store,{...actor,canRecordAttendance:true},body.code)});
 }catch{return reply(403,{error:'Entry unavailable or rejected'});}
}
