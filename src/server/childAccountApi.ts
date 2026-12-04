import {issueChallenge} from './authChallenge.ts';
import {sendAuthCode} from './authMail.ts';
import {Router,json} from 'express';
import {z} from 'zod';
import {randomUUID} from 'node:crypto';
import {sessionIdentity,sameOrigin,hashPassword} from './mysqlAuth.ts';
import {mutateDomainState} from './mysqlState.ts';
import {activeMember} from './accessPolicy.ts';
import {linkIndependentChildAccount} from '../lib/domainEngine.ts';
import {reserveMemberKeys} from './memberIdentityKeys.ts';
export const childAccountApi=Router();
const schema=z.object({guardianUid:z.string().optional(),dependentId:z.string().min(1).max(191),independentAccountEmail:z.string().email().max(254),independentPhoneLocalOrE164:z.string().max(30),password:z.string().min(12).max(128),guardianConsentConfirmed:z.literal(true)}).strict();
childAccountApi.post('/dependents/link-account',json({limit:'8kb'}),async(req,res)=>{
 if(!sameOrigin(req))return res.status(403).json({ok:false});
 try{
 const actor=await sessionIdentity(req),parsed=schema.safeParse(req.body);
 if(!actor||actor.kind!=='member')return res.status(401).json({ok:false});
 if(!parsed.success)return res.status(400).json({ok:false,error:'Invalid account details'});
 const b=parsed.data;
 const passwordHash=await hashPassword(b.password);
 const result=await mutateDomainState(async(state,conn)=>{
 if(!activeMember(state,actor))return {ok:false,error:'Permission denied'};
 const result=linkIndependentChildAccount(state,{...b,guardianUid:actor.uid});
 if(!result.ok||!result.linkedAccount||!result.dependent)return {ok:false,error:result.error};
 const profile=result.linkedAccount,oldUid=profile.uid,uid=randomUUID();
 profile.uid=uid;profile.membershipNumber='LG-'+uid;
 profile.accountStatus='pending_verification';profile.emailVerified=false;delete profile.passwordHash;
 result.dependent.linkedAccountUid=uid;
 for(const link of state.dependentAccountLinks)if(link.independentAccountUid===oldUid)link.independentAccountUid=uid;
 await conn.execute('INSERT INTO identities (uid,email,password_hash,kind,active,reset_required) VALUES (?,?,?,\'member\',0,0)',[uid,profile.email,passwordHash]);
 await reserveMemberKeys(conn,uid,{nationalId:profile.nationalId,phone:profile.phone,membershipNumber:profile.membershipNumber});
 const challenge=await issueChallenge(conn,uid,'email_verify');
 if(!challenge)throw new Error('Challenge unavailable');
 return {ok:true,verificationRequired:true,challenge,email:profile.email};
 });
 if(!result.ok||!('challenge' in result)||!result.challenge)return res.status(400).json({ok:false,error:result.error});
 try{await sendAuthCode(result.email!,result.challenge.code,'email_verify');}catch{return res.status(201).json({ok:true,verificationRequired:true,deliveryPending:true});}
 return res.status(201).json({ok:true,verificationRequired:true});
 }catch{return res.status(409).json({ok:false,error:'تعذر إنشاء الحساب أو توجد بيانات مسجلة مسبقاً'});}
});
