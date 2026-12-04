import { toggleArchiveCustomerProfile, assignCustomerPendingSubscriptionByStaff, performMembershipLifecycleOperation, type PermissionCode, type MembershipOperationLog } from '../lib/domainEngine.ts';
import { Router, json } from 'express';
import { sessionIdentity, sameOrigin } from './mysqlAuth.ts';
import { mutateDomainState } from './mysqlState.ts';
import { addDependentChild, submitSubscriptionRequest, recordSportsSessionAttendance, reverseSportsSessionAttendance, reviewAndActivateSubscriptionRequest, hasStaffPermission } from '../lib/domainEngine.ts';
export const domainApi=Router();
domainApi.post(['/dependents/add','/requests/submit','/attendance/checkin','/attendance/reverse','/requests/review','/staff/archive-customer','/staff/assign-subscription','/memberships/operation'],json({limit:'16kb'}),async(req,res)=>{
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
 if(req.path==='/staff/archive-customer'){
 if(!hasStaffPermission(staff.roleCode,'manage_customers')||typeof b.customerUid!=='string'||typeof b.archive!=='boolean')return deny();
 const result=toggleArchiveCustomerProfile(state,{staffId:staff.id,customerUid:b.customerUid,archive:b.archive});
 return {ok:result.ok,error:result.error};
 }
 if(req.path==='/staff/assign-subscription'){
 if(!hasStaffPermission(staff.roleCode,'manage_customers')||typeof b.customerUid!=='string'||typeof b.planId!=='string'||!['gym','martial_arts'].includes(b.planCategory)||!['self','dependent'].includes(b.beneficiaryType??'self'))return deny();
 if(b.beneficiaryType==='dependent'&&typeof b.dependentId!=='string')return deny();
 const customer=state.customerProfiles.find(c=>c.uid===b.customerUid&&!c.isArchived);
 if(!customer)return deny();
 const plans=b.planCategory==='gym'?state.gymPlans:state.sportsPlans;
 if(!plans.some(p=>p.id===b.planId))return deny();
 const beneficiaryId=b.beneficiaryType==='dependent'?b.dependentId:b.customerUid;
 if(state.subscriptionRequests.some(r=>r.requesterUid===b.customerUid&&r.beneficiaryId===beneficiaryId&&r.planCategory===b.planCategory&&r.planId===b.planId&&r.requestStatus==='pending_review'))return {ok:false,error:'يوجد طلب اشتراك معلق بالفعل'};
 return assignCustomerPendingSubscriptionByStaff(state,{staffId:staff.id,customerUid:b.customerUid,beneficiaryType:b.beneficiaryType,dependentId:b.dependentId,planCategory:b.planCategory,planId:b.planId,selectedSportProgramId:typeof b.selectedSportProgramId==='string'?b.selectedSportProgramId:undefined});
 }
 if(req.path==='/memberships/operation'){
 const permissions:Record<MembershipOperationLog['operationType'],PermissionCode>={pause:'pause_memberships',resume:'pause_memberships',freeze:'freeze_memberships',unfreeze:'freeze_memberships',extend:'renew_memberships',bonus_days:'renew_memberships',renew:'renew_memberships'};
 if(typeof b.operationType!=='string'||!Object.hasOwn(permissions,b.operationType))return deny();
 const op=b.operationType as MembershipOperationLog['operationType'];
 if(!hasStaffPermission(staff.roleCode,permissions[op])||!['gym','martial_arts'].includes(b.membershipCategory)||typeof b.membershipId!=='string'||typeof b.reason!=='string'||!Number.isInteger(b.days)||b.days<0||b.days>3650)return deny();
 if(b.months!==undefined&&(!Number.isInteger(b.months)||b.months<1||b.months>120))return deny();
 if(['pause','extend','bonus_days','freeze'].includes(op)&&b.days===0)return deny();
 return performMembershipLifecycleOperation(state,{staffId:staff.id,membershipCategory:b.membershipCategory,membershipId:b.membershipId,operationType:op,days:b.days,months:b.months,selectedPlanId:typeof b.selectedPlanId==='string'?b.selectedPlanId:undefined,reason:b.reason.slice(0,1000)});
 }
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
