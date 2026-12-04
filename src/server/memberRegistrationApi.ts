import { Router,json } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { RowDataPacket } from 'mysql2/promise';
import { transaction } from './mysql.ts';
import { mutateDomainState } from './mysqlState.ts';
import { hashPassword,sameOrigin,sessionIdentity } from './mysqlAuth.ts';
import { reserveMemberKeys } from './memberIdentityKeys.ts';
import { validateSaudiNationalId,validateSaudiPhone,parseAndValidateBirthDate } from '../lib/validators.ts';
import { issueChallenge,consumeChallenge } from './authChallenge.ts';
import { sendAuthCode } from './authMail.ts';
import { authorizedStaff } from './accessPolicy.ts';
export const memberRegistrationApi=Router();
const schema=z.object({fullName:z.string().trim().min(3).max(150),nationalId:z.string().max(20),phoneLocalOrE164:z.string().max(20),email:z.string().trim().email().max(254),calendarType:z.enum(['gregorian','hijri']),birthDateOriginal:z.string().max(10),password:z.string().min(12).max(256),confirmPassword:z.string().max(256)}).strict();
memberRegistrationApi.post('/session/register',json({limit:'4kb'}),async(req,res)=>{
 if(!sameOrigin(req))return res.status(403).json({ok:false});
 const parsed=schema.safeParse(req.body);if(!parsed.success)return res.status(400).json({ok:false});
 const d=parsed.data,id=validateSaudiNationalId(d.nationalId),phone=validateSaudiPhone(d.phoneLocalOrE164),dob=parseAndValidateBirthDate(d.birthDateOriginal,d.calendarType),email=d.email.toLowerCase();
 if(!id.valid||!phone.valid||!dob.valid||d.password!==d.confirmPassword||Buffer.byteLength(d.password)>256)return res.status(400).json({ok:false});
 try{
 const passwordHash=await hashPassword(d.password);
 const result=await mutateDomainState(async(state,conn)=>{
 if(state.customerProfiles.some(c=>c.nationalId===id.normalized||c.phone===phone.e164||c.email.toLowerCase()===email))return {ok:false as const};
 const uid='cust_'+randomUUID(),membershipNumber='LG-'+randomUUID(),now=new Date().toISOString();
 await conn.execute('INSERT INTO identities (uid,email,password_hash,kind,active,reset_required) VALUES (?,?,?,?,0,0)',[uid,email,passwordHash,'member']);
 await reserveMemberKeys(conn,uid,{nationalId:id.normalized,phone:phone.e164,membershipNumber});
 const challenge=await issueChallenge(conn,uid,'email_verify');if(!challenge)throw new Error('Challenge unavailable');
 state.customerProfiles.unshift({uid,membershipNumber,fullName:d.fullName,nationalId:id.normalized,email,phone:phone.e164,calendarType:d.calendarType,birthDateOriginal:dob.birthDateOriginal,birthDateGregorian:dob.birthDateGregorian,emailVerified:false,accountStatus:'pending_verification',createdAt:now,updatedAt:now});
 return {ok:true as const,challenge};
 });
 if(!result.ok)return res.status(409).json({ok:false});
 await sendAuthCode(email,result.challenge.code,'email_verify');
 return res.status(202).json({ok:true,challengeId:result.challenge.id});
 }catch{return res.status(409).json({ok:false});}
});
memberRegistrationApi.post('/session/register/verify',json({limit:'2kb'}),async(req,res)=>{
 if(!sameOrigin(req))return res.status(403).json({ok:false});
 const {challengeId,code}=req.body??{};
 if(typeof challengeId!=='string'||!/^[0-9a-f-]{36}$/.test(challengeId)||typeof code!=='string'||!/^\d{6}$/.test(code))return res.status(400).json({ok:false});
 try{
 const result=await mutateDomainState(async(state,conn)=>{
 const [rows]=await conn.execute<RowDataPacket[]>('SELECT uid FROM auth_challenges WHERE id=? AND purpose=?',[challengeId,'email_verify']);
 const uid=rows[0]?.uid;
 const member=state.customerProfiles.find(c=>c.uid===uid&&!c.isArchived&&c.accountStatus==='pending_verification');
 if(!member)return {ok:false};
 const [identities]=await conn.execute<RowDataPacket[]>('SELECT kind,active FROM identities WHERE uid=? FOR UPDATE',[uid]);
 if(identities[0]?.kind!=='member'||identities[0].active)return {ok:false};
 if(!await consumeChallenge(conn,challengeId,uid,'email_verify',code))return {ok:false};
 await conn.execute('UPDATE identities SET active=1 WHERE uid=?',[uid]);
 member.emailVerified=true;member.accountStatus='active';member.updatedAt=new Date().toISOString();
 return {ok:true};
 });
 return res.status(result.ok?200:400).json({ok:result.ok});
 }catch{return res.status(503).json({ok:false});}
});

memberRegistrationApi.post('/session/register/resend',json({limit:'2kb'}),async(req,res)=>{
 if(!sameOrigin(req))return res.status(403).json({ok:false});
 const parsed=z.string().trim().email().max(254).safeParse(req.body?.email);
 if(!parsed.success)return res.status(400).json({ok:false});
 let challengeId=randomUUID();
 try{
 const result=await transaction(async conn=>{
 const [rows]=await conn.execute<RowDataPacket[]>('SELECT uid,email FROM identities WHERE email=? AND kind=? AND active=0 AND reset_required=0 FOR UPDATE',[parsed.data.toLowerCase(),'member']);
 if(!rows[0])return null;
 const challenge=await issueChallenge(conn,rows[0].uid,'email_verify');
 return challenge?{...challenge,email:rows[0].email}:null;
 });
 if(result){await sendAuthCode(result.email,result.code,'email_verify');challengeId=result.id;}
 }catch{/* Do not disclose account existence or SMTP details. */}
 return res.status(202).json({ok:true,challengeId});
});

memberRegistrationApi.post('/staff/create-customer',json({limit:'4kb'}),async(req,res)=>{
 if(!sameOrigin(req))return res.status(403).json({ok:false});
 try{
 const actor=await sessionIdentity(req);if(!actor||actor.kind!=='staff')return res.status(403).json({ok:false});
 const parsed=schema.omit({password:true,confirmPassword:true}).safeParse(req.body);
 if(!parsed.success)return res.status(400).json({ok:false});
 const d=parsed.data,id=validateSaudiNationalId(d.nationalId),phone=validateSaudiPhone(d.phoneLocalOrE164),dob=parseAndValidateBirthDate(d.birthDateOriginal,d.calendarType),email=d.email.toLowerCase();
 if(!id.valid||!phone.valid||!dob.valid)return res.status(400).json({ok:false});
 const result=await mutateDomainState(async(state,conn)=>{
 const staff=authorizedStaff(state,actor,'manage_customers');if(!staff)return {ok:false};
 if(state.customerProfiles.some(c=>c.nationalId===id.normalized||c.phone===phone.e164||c.email.toLowerCase()===email))return {ok:false};
 const uid='cust_'+randomUUID(),membershipNumber='LG-'+randomUUID(),now=new Date().toISOString();
 await conn.execute('INSERT INTO identities (uid,email,password_hash,kind,active,reset_required) VALUES (?,?,NULL,?,0,1)',[uid,email,'member']);
 await reserveMemberKeys(conn,uid,{nationalId:id.normalized,phone:phone.e164,membershipNumber});
 state.customerProfiles.unshift({uid,membershipNumber,fullName:d.fullName,nationalId:id.normalized,email,phone:phone.e164,calendarType:d.calendarType,birthDateOriginal:dob.birthDateOriginal,birthDateGregorian:dob.birthDateGregorian,emailVerified:false,accountStatus:'pending_setup',createdByStaffId:staff.id,createdAt:now,updatedAt:now});
 state.auditLogs.unshift({id:randomUUID(),actorType:'staff',actorId:staff.id,actorName:staff.fullName,action:'MEMBER_SETUP_CREATED',entityType:'customer',entityId:uid,summaryAr:'إنشاء حساب مشترك بانتظار التفعيل',createdAt:now});
 return {ok:true};
 });
 return res.status(result.ok?201:409).json({ok:result.ok,setupRequired:result.ok});
 }catch{return res.status(503).json({ok:false});}
});
memberRegistrationApi.post('/session/setup/request',json({limit:'2kb'}),async(req,res)=>{
 if(!sameOrigin(req))return res.status(403).json({ok:false});
 const parsed=z.string().trim().email().max(254).safeParse(req.body?.email);if(!parsed.success)return res.status(400).json({ok:false});
 let challengeId=randomUUID();
 try{
 const result=await mutateDomainState(async(state,conn)=>{
 const member=state.customerProfiles.find(c=>c.email.toLowerCase()===parsed.data.toLowerCase()&&c.accountStatus==='pending_setup'&&!c.isArchived);
 if(!member)return {ok:false as const};
 const [rows]=await conn.execute<RowDataPacket[]>('SELECT kind,active,reset_required,password_hash FROM identities WHERE uid=? FOR UPDATE',[member.uid]);
 if(rows[0]?.kind!=='member'||rows[0].active||!rows[0].reset_required||rows[0].password_hash)return {ok:false as const};
 const challenge=await issueChallenge(conn,member.uid,'email_verify');
 return challenge?{ok:true as const,challenge,email:member.email}:{ok:false as const};
 });
 if(result.ok){await sendAuthCode(result.email,result.challenge.code,'email_verify');challengeId=result.challenge.id;}
 }catch{}
 return res.status(202).json({ok:true,challengeId});
});
memberRegistrationApi.post('/session/setup/complete',json({limit:'4kb'}),async(req,res)=>{
 if(!sameOrigin(req))return res.status(403).json({ok:false});
 const {challengeId,code,password}=req.body??{};
 if(typeof challengeId!=='string'||!/^[0-9a-f-]{36}$/.test(challengeId)||typeof code!=='string'||!/^\d{6}$/.test(code)||typeof password!=='string'||password.length<12||Buffer.byteLength(password)>256)return res.status(400).json({ok:false});
 try{
 const result=await mutateDomainState(async(state,conn)=>{
 const [ch]=await conn.execute<RowDataPacket[]>('SELECT uid FROM auth_challenges WHERE id=? AND purpose=?',[challengeId,'email_verify']);
 const uid=ch[0]?.uid,member=state.customerProfiles.find(c=>c.uid===uid&&c.accountStatus==='pending_setup'&&!c.isArchived);
 if(!member)return {ok:false};
 const [rows]=await conn.execute<RowDataPacket[]>('SELECT kind,active,reset_required,password_hash FROM identities WHERE uid=? FOR UPDATE',[uid]);
 if(rows[0]?.kind!=='member'||rows[0].active||!rows[0].reset_required||rows[0].password_hash)return {ok:false};
 if(!await consumeChallenge(conn,challengeId,uid,'email_verify',code))return {ok:false};
 const passwordHash=await hashPassword(password);
 await conn.execute('UPDATE identities SET password_hash=?,active=1,reset_required=0 WHERE uid=?',[passwordHash,uid]);
 member.emailVerified=true;member.accountStatus='active';member.updatedAt=new Date().toISOString();
 return {ok:true};
 });
 return res.status(result.ok?200:400).json({ok:result.ok});
 }catch{return res.status(503).json({ok:false});}
});
