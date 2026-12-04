import { test, expect } from 'bun:test';
import { eligible, issueGymEntry, redeemGymEntry, type GymEntryStore, type EntryToken } from './gymEntry.ts';
const member = {uid:'member1',accountStatus:'active'};
const membership = {id:'gym1',customerUid:'member1',beneficiaryId:'member1',status:'active',startDate:'2020-01-01',endDate:'2099-12-31'};
const actor = {uid:'member1',kind:'member' as const,canRecordAttendance:false};
test('eligible active membership',()=>expect(eligible(member,membership,Date.now())).toBe(true));
test('reject inactive memberships',()=>{
 for(const status of ['expired','frozen','paused','cancelled']) expect(eligible(member,{...membership,status},Date.now())).toBe(false);
});
test('reject archived or suspended accounts and mismatched ownership',()=>{
 expect(eligible({...member,isArchived:true},membership,Date.now())).toBe(false);
 expect(eligible({...member,accountStatus:'suspended'},membership,Date.now())).toBe(false);
 expect(eligible(member,{...membership,beneficiaryId:'other'},Date.now())).toBe(false);
});
test('Riyadh calendar date boundary',()=>{
 const m={...membership,startDate:'2026-12-04',endDate:'2026-12-04'};
 expect(eligible(member,m,Date.parse('2026-12-03T21:00:00Z'))).toBe(true);
 expect(eligible(member,m,Date.parse('2026-12-04T21:00:00Z'))).toBe(false);
});
test('issue stores digest, not raw code, with short expiry',async()=>{
 let saved:EntryToken|undefined;
 const store:GymEntryStore={getMember:async()=>member,getMembership:async()=>membership,putToken:async t=>{saved=t;},consume:async()=>null};
 const result=await issueGymEntry(store,actor);
 expect(result.code).toMatch(/^LG1\.[A-Za-z0-9_-]{43}$/);
 expect(saved?.digest).toMatch(/^[a-f0-9]{64}$/);
 expect(saved?.expiresAt).toBe(result.expiresAt);
 expect(result.expiresAt-Date.now()).toBeLessThanOrEqual(30000);
 await expect(redeemGymEntry(store,actor,result.code)).rejects.toThrow('Unauthorized');
 await expect(redeemGymEntry(store,{uid:'staff1',kind:'staff',canRecordAttendance:true},result.code)).rejects.toThrow('Entry rejected');
});
