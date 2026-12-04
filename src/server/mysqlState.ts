import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import { database, transaction } from './mysql.ts';
import type { LifeGymDatabaseState } from '../lib/domainEngine.ts';

function decode(row:RowDataPacket|undefined):LifeGymDatabaseState {
 if(!row)throw new Error('Database import required');
 const state=typeof row.payload==='string'?JSON.parse(row.payload):row.payload;
 if(!state||!Array.isArray(state.customerProfiles)||!Array.isArray(state.gymMemberships)||!Array.isArray(state.staffProfiles)||!state.cmsContent)throw new Error('Invalid imported state');
 return state;
}
export async function readDomainState():Promise<LifeGymDatabaseState>{
 const [rows]=await database().query<RowDataPacket[]>('SELECT payload FROM migration_state WHERE id=1');
 return decode(rows[0]);
}
// All domain mutations must use this repository, not browser state or temporary files.
// Serialize updates with QR redemption on the same row lock.
export async function mutateDomainState<T extends {ok:boolean}>(operation:(state:LifeGymDatabaseState,conn:PoolConnection)=>T|Promise<T>):Promise<T>{
 return transaction(async conn=>{
 const [rows]=await conn.query<RowDataPacket[]>('SELECT payload FROM migration_state WHERE id=1 FOR UPDATE');
 const state=decode(rows[0]);
 const result=await operation(state,conn);
 if(result.ok)await conn.execute('UPDATE migration_state SET payload=?,revision=revision+1 WHERE id=1',[JSON.stringify(state)]);
 return result;
 });
}
