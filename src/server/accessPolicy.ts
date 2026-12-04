import { hasStaffPermission, type LifeGymDatabaseState, type PermissionCode } from '../lib/domainEngine.ts';
import type { Identity } from './mysqlAuth.ts';
export function activeMember(state:LifeGymDatabaseState,actor:Identity){
 if(actor.kind!=='member')return null;
 return state.customerProfiles.find(c=>c.uid===actor.uid&&c.accountStatus==='active'&&!c.isArchived&&c.emailVerified)??null;
}
export function ownsBeneficiary(state:LifeGymDatabaseState,actor:Identity,beneficiaryId:string):boolean{
 if(!activeMember(state,actor))return false;
 return beneficiaryId===actor.uid||state.customerDependents.some(d=>d.id===beneficiaryId&&d.guardianUid===actor.uid);
}
export function authorizedStaff(state:LifeGymDatabaseState,actor:Identity,permission:PermissionCode){
 if(actor.kind!=='staff')return null;
 return state.staffProfiles.find(s=>s.uid===actor.uid&&s.active&&hasStaffPermission(s.roleCode,permission))??null;
}
