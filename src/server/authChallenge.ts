import { randomInt,randomUUID,createHmac,timingSafeEqual } from 'node:crypto';
import type { PoolConnection,RowDataPacket } from 'mysql2/promise';
export type ChallengePurpose='staff_mfa'|'password_reset'|'email_verify';
function digest(id:string,uid:string,purpose:ChallengePurpose,code:string){
 const secret=process.env.AUTH_OTP_SECRET;
 if(!secret||Buffer.byteLength(secret)<32)throw new Error('OTP secret missing');
 return createHmac('sha256',secret).update(JSON.stringify([id,uid,purpose,code])).digest();
}
export async function issueChallenge(conn:PoolConnection,uid:string,purpose:ChallengePurpose){
 const now=Date.now();
 const [identity]=await conn.execute<RowDataPacket[]>('SELECT uid FROM identities WHERE uid=? FOR UPDATE',[uid]);
 if(!identity.length)return null;
 const [recent]=await conn.execute<RowDataPacket[]>('SELECT COUNT(*) AS n FROM auth_challenges WHERE uid=? AND purpose=? AND created_at>?',[uid,purpose,now-3600000]);
 if(Number(recent[0].n)>=5)return null;
 const [last]=await conn.execute<RowDataPacket[]>('SELECT id FROM auth_challenges WHERE uid=? AND purpose=? AND created_at>? LIMIT 1',[uid,purpose,now-60000]);
 if(last.length)return null;
 const id=randomUUID(),code=String(randomInt(0,1000000)).padStart(6,'0');
 await conn.execute('UPDATE auth_challenges SET consumed_at=? WHERE uid=? AND purpose=? AND consumed_at IS NULL',[now,uid,purpose]);
 await conn.execute('INSERT INTO auth_challenges (id,uid,purpose,code_digest,expires_at,created_at) VALUES (?,?,?,?,?,?)',[id,uid,purpose,digest(id,uid,purpose,code),now+300000,now]);
 return {id,code,expiresAt:now+300000};
}
export async function consumeChallenge(conn:PoolConnection,id:string,uid:string,purpose:ChallengePurpose,code:string){
 if(!/^\\d{6}$/.test(code))return false;
 const [rows]=await conn.execute<RowDataPacket[]>('SELECT code_digest,expires_at,attempts,consumed_at FROM auth_challenges WHERE id=? AND uid=? AND purpose=? FOR UPDATE',[id,uid,purpose]);
 const row=rows[0],now=Date.now();
 if(!row||row.consumed_at!==null||Number(row.expires_at)<=now||Number(row.attempts)>=5)return false;
 const expected=digest(id,uid,purpose,code);
 const valid=Buffer.isBuffer(row.code_digest)&&row.code_digest.length===expected.length&&timingSafeEqual(row.code_digest,expected);
 await conn.execute('UPDATE auth_challenges SET attempts=attempts+1,consumed_at=? WHERE id=?',[valid?now:null,id]);
 return valid;
}
