import {Router,json} from 'express';
import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import {sameOrigin} from './mysqlAuth.ts';
import {mutateDomainState} from './mysqlState.ts';
export const contactApi=Router();
const schema=z.object({fullName:z.string().trim().min(2).max(150),phone:z.string().trim().regex(/^[+0-9 ()-]{7,25}$/),subject:z.string().trim().min(2).max(200),message:z.string().trim().min(2).max(3000)}).strict();
const limits=new Map<string,{count:number;until:number}>();
contactApi.post('/contact/submit',json({limit:'16kb'}),async(req,res)=>{
 if(!sameOrigin(req))return res.status(403).json({ok:false});
 const now=Date.now(),key=req.socket.remoteAddress||'unknown';
 for(const [k,v] of limits)if(v.until<=now)limits.delete(k);
 const item=limits.get(key)||{count:0,until:now+600000};
 if(item.count>=5||(!limits.has(key)&&limits.size>=10000))return res.status(429).json({ok:false,error:'يرجى المحاولة لاحقاً'});
 item.count++;limits.set(key,item);
 const parsed=schema.safeParse(req.body);
 if(!parsed.success)return res.status(400).json({ok:false,error:'تحقق من البيانات المدخلة'});
 try{
 const result=await mutateDomainState(state=>{
 state.contactInquiries.unshift({id:randomUUID(),...parsed.data,status:'new',createdAt:new Date().toISOString()});
 return {ok:true};
 });
 return res.status(201).json(result);
 }catch{return res.status(503).json({ok:false,error:'تعذر حفظ الاستفسار'});}
});
