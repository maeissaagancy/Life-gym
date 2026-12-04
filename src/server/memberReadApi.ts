import type { Request,Response } from 'express';
import { sessionIdentity } from './mysqlAuth.ts';
import { readDomainState } from './mysqlState.ts';
import { memberView } from './memberView.ts';
export async function memberReadApi(req:Request,res:Response){
 try{
 const actor=await sessionIdentity(req);
 if(!actor)return res.status(401).json({ok:false});
 const data=memberView(await readDomainState(),actor);
 if(!data)return res.status(403).json({ok:false});
 return res.json({ok:true,data});
 }catch{return res.status(503).json({ok:false});}
}
