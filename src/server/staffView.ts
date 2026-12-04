import { hasStaffPermission,type LifeGymDatabaseState,type PermissionCode } from '../lib/domainEngine.ts';
import type { Identity } from './mysqlAuth.ts';
export function staffView(state:LifeGymDatabaseState,actor:Identity){
 if(actor.kind!=='staff')return null;
 const staff=state.staffProfiles.find(s=>s.uid===actor.uid&&s.active);
 if(!staff)return null;
 const can=(p:PermissionCode)=>hasStaffPermission(staff.roleCode,p);
 const manage=can('manage_customers');
 const attendance=can('record_attendance')||can('reverse_attendance');
 const subscriptions=can('activate_memberships')||can('review_payments');
 const lifecycle=can('renew_memberships')||can('pause_memberships')||can('freeze_memberships');
 return {
 actor:{id:staff.id,uid:staff.uid,fullName:staff.fullName,roleCode:staff.roleCode},
 customers:manage?state.customerProfiles.map(c=>({uid:c.uid,membershipNumber:c.membershipNumber,fullName:c.fullName,email:c.email,phone:c.phone,accountStatus:c.accountStatus,isArchived:c.isArchived})):[],
 dependents:can('manage_children')?state.customerDependents.map(d=>({id:d.id,guardianUid:d.guardianUid,fullName:d.fullName,relationship:d.relationship})):[],
 staff:can('manage_staff')?state.staffProfiles.map(s=>({id:s.id,uid:s.uid,fullName:s.fullName,email:s.email,roleCode:s.roleCode,active:s.active})):[],
 gymMemberships:lifecycle||subscriptions?state.gymMemberships.map(m=>({id:m.id,customerUid:m.customerUid,beneficiaryId:m.beneficiaryId,beneficiaryName:m.beneficiaryName,membershipNumber:m.membershipNumber,status:m.status,startDate:m.startDate,endDate:m.endDate,planId:m.planId,planName:m.planName})):[],
 sportsMemberships:attendance||lifecycle||subscriptions?state.sportsMemberships.map(m=>({id:m.id,accountOwnerUid:m.accountOwnerUid,beneficiaryId:m.beneficiaryId,beneficiaryName:m.beneficiaryName,membershipNumber:m.membershipNumber,status:m.status,startDate:m.startDate,endDate:m.endDate,sessionsRemaining:m.sessionsRemaining,currentPeriodSessionsRemaining:m.currentPeriodSessionsRemaining,selectedSportName:m.selectedSportName})):[],
 requests:subscriptions?state.subscriptionRequests.map(r=>({id:r.id,requesterUid:r.requesterUid,beneficiaryName:r.beneficiaryName,planName:r.planName,requestStatus:r.requestStatus,paymentStatus:r.paymentStatus,...(can('review_payments')?{amountSar:r.amountSar}:{})})):[],
 attendance:attendance?state.sportsAttendance.map(r=>({id:r.id,membershipId:r.membershipId,beneficiaryName:r.beneficiaryName,attendanceDate:r.attendanceDate,attendanceTime:r.attendanceTime,status:r.status})):[],
 cms:can('manage_cms')?state.cmsContent:null,
 plans:can('manage_plans')?{gym:state.gymPlans,sports:state.sportsPlans}:null,
 audit:can('view_audit_logs')?state.auditLogs.map(a=>({id:a.id,actorType:a.actorType,actorId:a.actorId,action:a.action,entityType:a.entityType,entityId:a.entityId,createdAt:a.createdAt})):[],
 };
}
