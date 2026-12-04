import { test,expect } from 'bun:test';
import { activeMember,ownsBeneficiary,authorizedStaff } from './accessPolicy.ts';
import type { LifeGymDatabaseState } from '../lib/domainEngine.ts';
const state={customerProfiles:[{uid:'a',accountStatus:'active',emailVerified:true,isArchived:false},{uid:'b',accountStatus:'active',emailVerified:true,isArchived:false},{uid:'c',accountStatus:'suspended',emailVerified:true,isArchived:false}],customerDependents:[{id:'child-b',guardianUid:'b'},{id:'child-a',guardianUid:'a'}],staffProfiles:[{uid:'staff',active:true,roleCode:'attendance_officer'}]} as unknown as LifeGymDatabaseState;
test('member cannot access another member or dependent',()=>{
 const actor={uid:'a',kind:'member'} as const;
 expect(ownsBeneficiary(state,actor,'a')).toBe(true);
 expect(ownsBeneficiary(state,actor,'child-a')).toBe(true);
 expect(ownsBeneficiary(state,actor,'b')).toBe(false);
 expect(ownsBeneficiary(state,actor,'child-b')).toBe(false);
});
test('suspended and forged roles fail',()=>{
 expect(activeMember(state,{uid:'c',kind:'member'})).toBeNull();
 expect(authorizedStaff(state,{uid:'a',kind:'staff'},'record_attendance')).toBeNull();
 expect(authorizedStaff(state,{uid:'staff',kind:'member'},'record_attendance')).toBeNull();
 expect(authorizedStaff(state,{uid:'staff',kind:'staff'},'manage_staff')).toBeNull();
 expect(authorizedStaff(state,{uid:'staff',kind:'staff'},'record_attendance')).not.toBeNull();
});
