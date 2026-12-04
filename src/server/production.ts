import {childAccountApi} from './childAccountApi.ts';
import {contactApi} from './contactApi.ts';
import { memberRegistrationApi } from './memberRegistrationApi.ts';
import { passwordResetApi } from './passwordResetApi.ts';
import { staffSecurityApi } from './staffSecurityApi.ts';
import { staffReadApi } from './staffReadApi.ts';
import { memberReadApi } from './memberReadApi.ts';
import { contentAdminApi } from './contentAdminApi.ts';
import { domainApi } from './domainApi.ts';
import { publicDataApi } from './publicDataApi.ts';
import express from 'express';
import path from 'node:path';
import { database } from './mysql.ts';
import { completeStaffMfa, login, logout, sessionIdentity, sameOrigin } from './mysqlAuth.ts';
import { mysqlEntryApi } from './mysqlEntryApi.ts';
const app=express();
app.disable('x-powered-by');
app.use((_req,res,next)=>{res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','same-origin');res.setHeader('X-Frame-Options','DENY');next();});
app.use('/api',(_req,res,next)=>{res.setHeader('Cache-Control','no-store');next();});
app.get('/api/health',async(_req,res)=>{try{await database().query('SELECT 1');res.json({ok:true});}catch{res.status(503).json({ok:false});}});
const limits=new Map<string,{count:number;until:number}>();
app.post('/api/session/login',express.json({limit:'8kb'}),async(req,res)=>{
 if(!sameOrigin(req))return res.status(403).json({ok:false});
 const now=Date.now();
 for(const [key,v] of limits)if(v.until<=now)limits.delete(key);
 const key=req.socket.remoteAddress||'unknown';
 const item=limits.get(key)||{count:0,until:now+60000};
 if(item.count>=10||limits.size>=10000&&!limits.has(key))return res.status(429).json({ok:false});
 item.count++;limits.set(key,item);
 try{const actor=await login(req.body?.email,req.body?.password,res);if(actor&&'mfaRequired' in actor)return res.status(202).json({ok:true,...actor});return res.status(actor?200:401).json({ok:!!actor,actor});}
 catch{return res.status(503).json({ok:false});}
});
app.post('/api/session/mfa',express.json({limit:'2kb'}),async(req,res)=>{
 if(!sameOrigin(req))return res.status(403).json({ok:false});
 try{const actor=await completeStaffMfa(req.body?.challengeId,req.body?.code,res);return res.status(actor?200:401).json({ok:!!actor,actor});}catch{return res.status(503).json({ok:false});}
});
app.get('/api/session/me',async(req,res)=>{try{const actor=await sessionIdentity(req);res.status(actor?200:401).json({ok:!!actor,actor});}catch{res.status(503).json({ok:false});}});
app.post('/api/session/logout',async(req,res)=>{if(!sameOrigin(req))return res.status(403).json({ok:false});try{await logout(req,res);return res.json({ok:true});}catch{return res.status(503).json({ok:false});}});
app.use((req,res,next)=>{void mysqlEntryApi(req,res,next).catch(()=>{if(!res.headersSent)res.status(503).json({ok:false});});});
app.get('/api/public/content',publicDataApi);
app.get('/api/member/me',memberReadApi);
app.get('/api/staff/dashboard',staffReadApi);
app.use('/api',contactApi);
app.use('/api',childAccountApi);
app.use('/api',domainApi);
app.use('/api',contentAdminApi);
app.use('/api',staffSecurityApi);
app.use('/api',passwordResetApi);
app.use('/api',memberRegistrationApi);
// Never expose the legacy unauthenticated state or restore endpoints.
app.use('/api',(_req,res)=>res.status(404).json({ok:false,error:'Endpoint unavailable'}));
const dist=path.resolve(process.cwd(),'dist');
app.use(express.static(dist,{index:false,dotfiles:'deny'}));
app.get('*',(_req,res)=>res.sendFile(path.join(dist,'index.html')));
const port=Number(process.env.PORT||3000);
if(!process.env.APP_ORIGIN||!process.env.APP_ORIGIN.startsWith('https://'))throw new Error('HTTPS APP_ORIGIN required');
app.listen(port,'0.0.0.0',()=>console.log('LIFE GYM server listening'));
