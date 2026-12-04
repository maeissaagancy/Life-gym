import { issueChallenge,consumeChallenge } from './authChallenge.ts';
import { sendAuthCode } from './authMail.ts';
import { randomBytes, createHash } from 'node:crypto';
import { verify, hash, argon2id } from 'argon2';
import type { RowDataPacket } from 'mysql2/promise';
import { database, transaction } from './mysql.ts';
import type { IncomingMessage, ServerResponse } from 'node:http';
const COOKIE='__Host-lifegym_session';
const TTL=8*60*60*1000;
const digest=(s:string)=>createHash('sha256').update(s).digest();
export type Identity={uid:string;kind:'member'|'staff'};
export async function hashPassword(password:string){
 if(password.length<12||Buffer.byteLength(password)>256)throw new Error('Invalid password length');
 return hash(password,{type:argon2id,memoryCost:65536,timeCost:3,parallelism:1});
}
export async function login(email:string,password:string,res:ServerResponse):Promise<Identity|{mfaRequired:true;challengeId:string}|null>{
 if(typeof email!=='string'||typeof password!=='string'||email.length>254||Buffer.byteLength(password)>256)return null;
 const [rows]=await database().execute<RowDataPacket[]>('SELECT uid,kind,password_hash,active,reset_required FROM identities WHERE email=?',[email.trim().toLowerCase()]);
 const row=rows[0];
 if(!row||!row.active||row.reset_required||!row.password_hash||!row.password_hash.startsWith('$argon2id$'))return null;
 if(!await verify(row.password_hash,password))return null;
 if(row.kind==='staff'){
 const challenge=await transaction(async conn=>{
 const [current]=await conn.execute<RowDataPacket[]>('SELECT active,reset_required,password_hash FROM identities WHERE uid=? FOR UPDATE',[row.uid]);
 if(!current[0]?.active||current[0].reset_required||current[0].password_hash!==row.password_hash)return null;
 return issueChallenge(conn,row.uid,'staff_mfa');
 });
 if(!challenge)return null;
 await sendAuthCode(email.trim().toLowerCase(),challenge.code,'staff_mfa');
 return {mfaRequired:true,challengeId:challenge.id};
 }
 const token=randomBytes(32).toString('base64url');
 const now=Date.now();
 const ok=await transaction(async conn=>{
 const [current]=await conn.execute<RowDataPacket[]>('SELECT active,reset_required,password_hash FROM identities WHERE uid=? FOR UPDATE',[row.uid]);
 if(!current[0]?.active||current[0].reset_required||current[0].password_hash!==row.password_hash)return false;
 await conn.execute('INSERT INTO auth_sessions (digest,uid,expires_at,created_at) VALUES (?,?,?,?)',[digest(token),row.uid,now+TTL,now]);
 return true;
 });
 if(!ok)return null;
 res.setHeader('Set-Cookie',COOKIE+'='+token+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+TTL/1000);
 return {uid:row.uid,kind:row.kind};
}
function sessionToken(req:IncomingMessage){
 const parts=(req.headers.cookie||'').split(';').map(s=>s.trim()).filter(s=>s.startsWith(COOKIE+'='));
 if(parts.length!==1)return null;
 const token=parts[0].slice(COOKIE.length+1);
 return /^[A-Za-z0-9_-]{43}$/.test(token)?token:null;
}
export async function sessionIdentity(req:IncomingMessage):Promise<Identity|null>{
 const token=sessionToken(req);if(!token)return null;
 const [rows]=await database().execute<RowDataPacket[]>('SELECT i.uid,i.kind FROM auth_sessions s JOIN identities i ON i.uid=s.uid WHERE s.digest=? AND s.expires_at>? AND i.active=1 AND i.reset_required=0',[digest(token),Date.now()]);
 return rows[0]?{uid:rows[0].uid,kind:rows[0].kind}:null;
}
export async function logout(req:IncomingMessage,res:ServerResponse){
 const token=sessionToken(req);
 if(token)await database().execute('DELETE FROM auth_sessions WHERE digest=?',[digest(token)]);
 res.setHeader('Set-Cookie',COOKIE+'=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0');
}
export function sameOrigin(req:IncomingMessage){
 const expected=process.env.APP_ORIGIN;
 return !!expected&&req.headers.origin===expected;
}

export async function completeStaffMfa(id:string,code:string,res:ServerResponse):Promise<Identity|null>{
 if(typeof id!=='string'||!/^[0-9a-f-]{36}$/.test(id)||typeof code!=='string'||!/^\d{6}$/.test(code))return null;
 const token=randomBytes(32).toString('base64url');
 const actor=await transaction(async conn=>{
 const [challenges]=await conn.execute<RowDataPacket[]>('SELECT uid FROM auth_challenges WHERE id=? AND purpose=?',[id,'staff_mfa']);
 const uid=challenges[0]?.uid;if(!uid)return null;
 const [rows]=await conn.execute<RowDataPacket[]>('SELECT uid,kind,active,reset_required FROM identities WHERE uid=? FOR UPDATE',[uid]);
 if(rows[0]?.kind!=='staff'||!rows[0].active||rows[0].reset_required)return null;
 if(!await consumeChallenge(conn,id,uid,'staff_mfa',code))return null;
 const now=Date.now();
 await conn.execute('INSERT INTO auth_sessions (digest,uid,expires_at,created_at) VALUES (?,?,?,?)',[digest(token),uid,now+TTL,now]);
 return {uid:String(uid),kind:'staff' as const};
 });
 if(actor)res.setHeader('Set-Cookie',COOKIE+'='+token+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+TTL/1000);
 return actor;
}
