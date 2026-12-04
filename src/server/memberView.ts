import type { LifeGymDatabaseState } from '../lib/domainEngine.ts';
import type { Identity } from './mysqlAuth.ts';
import { activeMember,ownsBeneficiary } from './accessPolicy.ts';
export function memberView(state:LifeGymDatabaseState,actor:Identity){
 const c=activeMember(state,actor);
 if(!c)return null;
 const uid=c.uid;
 const owns=(id:string)=>ownsBeneficiary(state,actor,id);
 return {
 profile:{uid,membershipNumber:c.membershipNumber,fullName:c.fullName,email:c.email,phone:c.phone,calendarType:c.calendarType,birthDateOriginal:c.birthDateOriginal,birthDateGregorian:c.birthDateGregorian,emailVerified:c.emailVerified,accountStatus:c.accountStatus},
 dependents:state.customerDependents.filter(d=>d.guardianUid===uid),
 gymMemberships:state.gymMemberships.filter(m=>m.customerUid===uid&&owns(m.beneficiaryId)),
 sportsMemberships:state.sportsMemberships.filter(m=>m.accountOwnerUid===uid&&owns(m.beneficiaryId)),
 sportsAttendance:state.sportsAttendance.filter(m=>m.accountOwnerUid===uid&&owns(m.beneficiaryId)),
 subscriptionRequests:state.subscriptionRequests.filter(r=>r.requesterUid===uid&&owns(r.beneficiaryId)),
 notifications:state.notifications.filter(n=>n.recipientUid===uid),
 };
}
