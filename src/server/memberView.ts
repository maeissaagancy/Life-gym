import type { LifeGymDatabaseState } from '../lib/domainEngine.ts';
import type { Identity } from './mysqlAuth.ts';
import { activeMember,ownsBeneficiary } from './accessPolicy.ts';
export function memberView(state:LifeGymDatabaseState,actor:Identity){
 const c=activeMember(state,actor);
 if(!c)return null;
 const uid=c.uid;
 const owns=(id:string)=>ownsBeneficiary(state,actor,id);
 const linked=state.customerDependents.find(d=>d.linkedAccountUid===uid&&state.dependentAccountLinks.some(l=>l.dependentId===d.id&&l.guardianUid===d.guardianUid&&l.independentAccountUid===uid&&l.verifiedByGuardian));
 const shared=(owner:string,id:string)=>!!linked&&linked.guardianUid===owner&&linked.id===id;
 return {
 profile:{uid,membershipNumber:c.membershipNumber,fullName:c.fullName,email:c.email,phone:c.phone,calendarType:c.calendarType,birthDateOriginal:c.birthDateOriginal,birthDateGregorian:c.birthDateGregorian,emailVerified:c.emailVerified,accountStatus:c.accountStatus},
 dependents:state.customerDependents.filter(d=>d.guardianUid===uid),
 gymMemberships:state.gymMemberships.filter(m=>(m.customerUid===uid&&owns(m.beneficiaryId))||shared(m.customerUid,m.beneficiaryId)),
 sportsMemberships:state.sportsMemberships.filter(m=>(m.accountOwnerUid===uid&&owns(m.beneficiaryId))||shared(m.accountOwnerUid,m.beneficiaryId)),
 sportsAttendance:state.sportsAttendance.filter(m=>(m.accountOwnerUid===uid&&owns(m.beneficiaryId))||shared(m.accountOwnerUid,m.beneficiaryId)),
 subscriptionRequests:state.subscriptionRequests.filter(r=>r.requesterUid===uid&&owns(r.beneficiaryId)),
 notifications:state.notifications.filter(n=>n.recipientUid===uid),
 };
}
