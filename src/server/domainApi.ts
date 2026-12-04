import { Router, json } from 'express';
import { sessionIdentity, sameOrigin } from './mysqlAuth.ts';
import { mutateDomainState } from './mysqlState.ts';
import { addDependentChild, submitSubscriptionRequest, recordSportsSessionAttendance, reverseSportsSessionAttendance, reviewAndActivateSubscriptionRequest, hasStaffPermission } from '../lib/domainEngine.ts';
export const domainApi=Router();
domainApi.post(['/dependents/add','/requests/submit','/attendance/checkin','/attendance/reverse','/requests/review'],json({limit:'16kb'}),async(req,res)=>{
 if(!sameOrigin(req))return res.status(403).json({ok:false,error:'Origin rejected'});
 try{
 const actor=await sessionIdentity(req);
 if(!actor)return res.status(401).json({ok:false,error:'Authentication required'});
 const b=req.body;
 if(!b||typeof b!=='object'||Array.isArray(b))return res.status(400).json({ok:false,error:'Invalid payload'});
 const result=await mutateDomainState(state=>{
 const deny=()=>({ok:false,error:'Permission denied or invalid request'});
 if(actor.kind==='member'){
 const member=state.customerProfiles.find(c=>c.uid===actor.uid&&c.accountStatus==='active'&&!c.isArchived&&c.emailVerified);
 if(!member)return deny();
 if(req.path==='/dependents/add'){
 if(typeof b.fullName!=='string'||!b.fullName.trim()||b.fullName.length>150||typeof b.nationalId!=='string'||typeof b.birthDateOriginal!=='string'||!['gregorian','hijri'].includes(b.calendarType)||b.guardianConsent!==true||b.relationship!=='ابن')return deny();
 return addDependentChild(state,{guardianUid:actor.uid,fullName:b.fullName,nationalId:b.nationalId,relationship:b.relationship,calendarType:b.calendarType,birthDateOriginal:b.birthDateOriginal,guardianConsent:true});
 }
 if(req.path==='/requests/submit'){
 if(!['self','dependent'].includes(b.beneficiaryType)||!['gym','martial_arts'].includes(b.planCategory)||typeof b.planId!=='string')return deny();
 if(b.paymentMethod!==undefined&&!['bank_transfer','mada_pos','cash_at_club'].includes(b.paymentMethod))return deny();
 if(state.subscriptionRequests.some(r=>r.requesterUid===actor.uid&&r.beneficiaryId===(b.beneficiaryType==='self'?actor.uid:b.dependentId)&&r.planId===b.planId&&r.planCategory===b.planCategory&&r.requestStatus==='pending_review'))return {ok:false,error:'يوجد طلب اشتراك معلق بالفعل'};
 return submitSubscriptionRequest(state,{requesterUid:actor.uid,beneficiaryType:b.beneficiaryType,dependentId:typeof b.dependentId==='string'?b.dependentId:undefined,planCategory:b.planCategory,planId:b.planId,selectedSportProgramId:typeof b.selectedSportProgramId==='string'?b.selectedSportProgramId:undefined,paymentMethod:b.paymentMethod,paymentReference:typeof b.paymentReference==='string'?b.paymentReference.slice(0,200):undefined});
 }
 return deny();
 }
 const staff=state.staffProfiles.find(s=>s.uid===actor.uid&&s.active);
 if(!staff)return deny();
 if(req.path==='/attendance/checkin'&&hasStaffPermission(staff.roleCode,'record_attendance')){
 if(typeof b.membershipId!=='string'||typeof b.expectedBeneficiaryId!=='string'||b.identityVerifiedByStaff!==true||typeof b.idempotencyKey!=='string'||!b.idempotencyKey||b.idempotencyKey.length>150)return deny();
 return recordSportsSessionAttendance(state,{staffId:staff.id,membershipId:b.membershipId,expectedBeneficiaryId:b.expectedBeneficiaryId,identityVerifiedByStaff:true,idempotencyKey:b.idempotencyKey});
 }
 if(req.path==='/attendance/reverse'&&hasStaffPermission(staff.roleCode,'reverse_attendance')){
 if(typeof b.attendanceId!=='string'||typeof b.reason!=='string')return deny();
 return reverseSportsSessionAttendance(state,{staffId:staff.id,attendanceId:b.attendanceId,reason:b.reason.slice(0,1000)});
 }
 if(req.path==='/requests/review'){
 if(typeof b.requestId!=='string'||!['verify_payment_only','approve_and_activate','reject'].includes(b.decision))return deny();
 if(!hasStaffPermission(staff.roleCode,b.decision==='approve_and_activate'?'activate_memberships':'review_payments'))return deny();
 const target=state.subscriptionRequests.find(r=>r.id===b.requestId);
 if(!target||target.requestStatus!=='pending_review')return deny();
 return reviewAndActivateSubscriptionRequest(state,{staffId:staff.id,requestId:b.requestId,decision:b.decision,rejectionReason:typeof b.rejectionReason==='string'?b.rejectionReason.slice(0,1000):undefined});
 }
 return deny();
 });
 return res.status(result.ok?200:400).json(result);
 }catch{return res.status(503).json({ok:false,error:'Operation unavailable'});}
});
