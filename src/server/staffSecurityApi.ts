import { Router,json } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { RowDataPacket } from 'mysql2/promise';
import { sessionIdentity,sameOrigin } from './mysqlAuth.ts';
import { mutateDomainState } from './mysqlState.ts';
import { authorizedStaff } from './accessPolicy.ts';
export const staffSecurityApi=Router();
const roles=z.enum(['club_manager','receptionist','subscriptions_officer','attendance_officer','finance_auditor']);
const schema=z.object({uid:z.string().min(1).max(191),active:z.boolean(),roleCode:roles}).strict();
const titles={club_manager:'مدير النادي',receptionist:'موظف الاستقبال',subscriptions_officer:'مسؤول الاشتراكات',attendance_officer:'مسؤول الحضور',finance_auditor:'المراجع المالي'};
staffSecurityApi.post('/staff/security/update',json({limit:'8kb'}),async(req,res)=>{
 if(!sameOrigin(req))return res.status(403).json({ok:false});
 try{
 const actor=await sessionIdentity(req);
 if(!actor||actor.kind!=='staff')return res.status(403).json({ok:false});
 const parsed=schema.safeParse(req.body);
 if(!parsed.success)return res.status(400).json({ok:false});
 const b=parsed.data;
 const result=await mutateDomainState(async(state,conn)=>{
 const admin=authorizedStaff(state,actor,'manage_staff');
 if(!admin||admin.roleCode!=='system_admin'||b.uid===actor.uid)return {ok:false};
 const target=state.staffProfiles.find(s=>s.uid===b.uid);
 if(!target||target.roleCode==='system_admin')return {ok:false};
 const [rows]=await conn.execute<RowDataPacket[]>('SELECT uid,kind FROM identities WHERE uid=? FOR UPDATE',[b.uid]);
 if(rows[0]?.kind!=='staff')return {ok:false};
 const before={roleCode:target.roleCode,active:target.active};
 target.roleCode=b.roleCode;target.roleTitleAr=titles[b.roleCode];target.active=b.active;
 await conn.execute('UPDATE identities SET active=? WHERE uid=? AND kind=?',[b.active,b.uid,'staff']);
 await conn.execute('DELETE FROM auth_sessions WHERE uid=?',[b.uid]);
 state.auditLogs.unshift({id:randomUUID(),actorType:'staff',actorId:admin.id,actorName:admin.fullName,action:'STAFF_SECURITY_UPDATE',entityType:'staff',entityId:target.id,summaryAr:'تحديث صلاحيات الموظف وإلغاء جلساته',beforeSnapshot:before,afterSnapshot:{roleCode:target.roleCode,active:target.active},createdAt:new Date().toISOString()});
 return {ok:true};
 });
 return res.status(result.ok?200:403).json(result);
 }catch{return res.status(503).json({ok:false});}
});
