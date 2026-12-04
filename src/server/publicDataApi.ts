import type { Request, Response } from 'express';
import { readDomainState } from './mysqlState.ts';
export async function publicDataApi(_req:Request,res:Response){
 try{
 const state=await readDomainState();
 // Explicitly exclude customer, staff, credential, OTP and attendance data.
 res.json({ok:true,data:{cmsContent:state.cmsContent,gymPlans:state.gymPlans,sportsPlans:state.sportsPlans}});
 }catch{res.status(503).json({ok:false,error:'Public data unavailable'});}
}
