import { Router,json } from 'express';
import { randomUUID } from 'node:crypto';
import type { RowDataPacket } from 'mysql2/promise';
import { transaction } from './mysql.ts';
import { hashPassword,sameOrigin } from './mysqlAuth.ts';
import { issueChallenge,consumeChallenge } from './authChallenge.ts';
import { sendAuthCode } from './authMail.ts';
export const passwordResetApi=Router();
passwordResetApi.post('/session/reset/request',json({limit:'2kb'}),async(req,res)=>{
 if(!sameOrigin(req))return res.status(403).json({ok:false});
 const email=req.body?.email;
 if(typeof email!=='string'||email.length>254)return res.status(400).json({ok:false});
 let challengeId=randomUUID();
 try{
 const result=await transaction(async conn=>{
 const [rows]=await conn.execute<RowDataPacket[]>('SELECT uid,email FROM identities WHERE email=? AND active=1 FOR UPDATE',[email.trim().toLowerCase()]);
 if(!rows[0])return null;
 const challenge=await issueChallenge(conn,rows[0].uid,'password_reset');
 return challenge?{...challenge,email:rows[0].email}:null;
 });
 if(result){await sendAuthCode(result.email,result.code,'password_reset');challengeId=result.id;}
 }catch{/* Generic response avoids exposing account existence or mail failures. */}
 return res.status(202).json({ok:true,challengeId});
});
passwordResetApi.post('/session/reset/complete',json({limit:'4kb'}),async(req,res)=>{
 if(!sameOrigin(req))return res.status(403).json({ok:false});
 const {challengeId,code,password}=req.body??{};
 if(typeof challengeId!=='string'||!/^[0-9a-f-]{36}$/.test(challengeId)||typeof code!=='string'||!/^\d{6}$/.test(code)||typeof password!=='string'||password.length<12||Buffer.byteLength(password)>256)return res.status(400).json({ok:false});
 try{
 const ok=await transaction(async conn=>{
 const [challenges]=await conn.execute<RowDataPacket[]>('SELECT uid FROM auth_challenges WHERE id=? AND purpose=?',[challengeId,'password_reset']);
 const uid=challenges[0]?.uid;if(!uid)return false;
 const [rows]=await conn.execute<RowDataPacket[]>('SELECT active FROM identities WHERE uid=? FOR UPDATE',[uid]);
 if(!rows[0]?.active)return false;
 if(!await consumeChallenge(conn,challengeId,uid,'password_reset',code))return false;
 const passwordHash=await hashPassword(password);
 await conn.execute('UPDATE identities SET password_hash=?,reset_required=0 WHERE uid=?',[passwordHash,uid]);
 await conn.execute('DELETE FROM auth_sessions WHERE uid=?',[uid]);
 await conn.execute('UPDATE auth_challenges SET consumed_at=? WHERE uid=? AND consumed_at IS NULL',[Date.now(),uid]);
 return true;
 });
 return res.status(ok?200:400).json({ok});
 }catch{return res.status(503).json({ok:false});}
});
