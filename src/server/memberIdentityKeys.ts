import type { PoolConnection } from 'mysql2/promise';
import { validateSaudiNationalId,validateSaudiPhone } from '../lib/validators.ts';
export function normalizeMemberKeys(input:{nationalId:string;phone:string;membershipNumber:string}){
 const id=validateSaudiNationalId(input.nationalId);
 const phone=validateSaudiPhone(input.phone);
 const membershipNumber=input.membershipNumber.trim();
 if(!id.valid||!phone.valid||!membershipNumber||membershipNumber.length>191)throw new Error('Invalid member identity');
 return {nationalId:id.normalized,mobile:phone.e164,membershipNumber};
}
// Call inside the same transaction as identity and domain profile creation.
export async function reserveMemberKeys(conn:PoolConnection,uid:string,input:{nationalId:string;phone:string;membershipNumber:string}){
 const keys=normalizeMemberKeys(input);
 await conn.execute('INSERT INTO member_identity_keys (uid,national_id,mobile,membership_number) VALUES (?,?,?,?)',[uid,keys.nationalId,keys.mobile,keys.membershipNumber]);
 return keys;
}
