import type { RowDataPacket, PoolConnection } from 'mysql2/promise';
import { database, transaction } from './mysql.ts';
import { eligible, type GymEntryStore, type EntryMember, type EntryMembership, type EntryToken, type EntryRecord } from './gymEntry.ts';
import { hasStaffPermission, type LifeGymDatabaseState } from '../lib/domainEngine.ts';
async function readState(conn: Pick<PoolConnection,'query'>, lock=false):Promise<LifeGymDatabaseState> {
 const [rows]=await conn.query<RowDataPacket[]>('SELECT payload FROM migration_state WHERE id=1'+(lock?' FOR UPDATE':''));
 if(!rows.length) throw new Error('Migration state not imported');
 return typeof rows[0].payload==='string'?JSON.parse(rows[0].payload):rows[0].payload;
}
export class MysqlGymEntryStore implements GymEntryStore {
 async getMember(uid:string):Promise<EntryMember|null>{
 const state=await readState(database());
 return state.customerProfiles.find(m=>m.uid===uid)??null;
 }
 async getMembership(uid:string):Promise<EntryMembership|null>{
 const state=await readState(database());
 const member=state.customerProfiles.find(m=>m.uid===uid)??null;
 return state.gymMemberships.find(m=>eligible(member,m,Date.now()))??null;
 }
 async putToken(t:EntryToken):Promise<void>{
 await database().execute('INSERT INTO gym_entry_tokens (digest,uid,membership_id,expires_at) VALUES (?,?,?,?)',[t.digest,t.uid,t.membershipId,t.expiresAt]);
 }
 async consume(digest:string,staffUid:string,now:number):Promise<EntryRecord|null>{
 return transaction(async conn=>{
 const state=await readState(conn,true);
 const [staffRows]=await conn.execute<RowDataPacket[]>('SELECT uid FROM identities WHERE uid=? AND kind=? AND active=1 FOR UPDATE',[staffUid,'staff']);
 const staff=state.staffProfiles.find(s=>s.uid===staffUid);
 if(!staffRows.length||!staff?.active||!hasStaffPermission(staff.roleCode,'record_attendance'))return null;
 const [rows]=await conn.execute<RowDataPacket[]>('SELECT * FROM gym_entry_tokens WHERE digest=? FOR UPDATE',[digest]);
 const t=rows[0];const checkedAt=Math.max(now,Date.now());
 if(!t||t.consumed_at!==null||Number(t.expires_at)<=checkedAt)return null;
 const member=state.customerProfiles.find(m=>m.uid===t.uid)??null;
 const membership=state.gymMemberships.find(m=>m.id===t.membership_id)??null;
 const [members]=await conn.execute<RowDataPacket[]>('SELECT uid FROM identities WHERE uid=? AND kind=? AND active=1 FOR UPDATE',[t.uid,'member']);
 if(!members.length||!eligible(member,membership,checkedAt))return null;
 await conn.execute('UPDATE gym_entry_tokens SET consumed_at=? WHERE digest=?',[checkedAt,digest]);
 await conn.execute('INSERT INTO gym_entry_records (digest,uid,membership_id,staff_uid,entered_at) VALUES (?,?,?,?,?)',[digest,t.uid,t.membership_id,staffUid,checkedAt]);
 return {uid:t.uid,membershipId:t.membership_id,staffUid,enteredAt:checkedAt};
 });
 }
}
