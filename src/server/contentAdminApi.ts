import { Router,json } from 'express';
import { z } from 'zod';
import { sessionIdentity,sameOrigin } from './mysqlAuth.ts';
import { mutateDomainState } from './mysqlState.ts';
import { hasStaffPermission } from '../lib/domainEngine.ts';
export const contentAdminApi=Router();
const text=z.string().max(10000);
const count=z.number().int().min(0).max(3650);
const price=z.number().finite().min(0).max(1000000);
const cms=z.object({heroTitle:text,heroSubtitle:text,heroPrimaryCta:text,heroSecondaryCta:text,aboutTitle:text,aboutSubtitle:text,aboutDescription:text,whyLifeGymTitle:text,martialArtsSectionTitle:text,martialArtsMarketingSubtitle:text,martialArtsBenefits:z.array(text).max(50),addressText:text,phoneLocal:text,whatsappE164:text,seoTitle:text,seoDescription:text,brandNameText:text,showBrandName:z.boolean(),publicLogoScale:z.number().min(0.1).max(10),features:z.array(z.object({id:z.string().max(191),title:text,description:text,iconName:z.string().max(100),order:count})).max(100)}).partial().strict();
const plan=z.object({id:z.string().min(1).max(191),name:text.optional(),priceSar:price.optional(),previousPriceSar:price.optional(),durationMonths:z.number().int().min(1).max(120).optional(),BonusDays:count.optional(),allowPause:z.boolean().optional(),maxPauseCount:count.optional(),maxPauseDaysTotal:count.optional(),displayOrder:count.optional(),isPublished:z.boolean().optional(),cardAccessText:text.optional(),showAccessText:z.boolean().optional(),showPauseInfo:z.boolean().optional()}).strict();
const schema=z.object({cmsContent:cms.optional(),gymPlans:z.array(plan).max(200).optional(),sportsPlans:z.array(plan).max(200).optional()}).strict();
contentAdminApi.post('/cms/update',json({limit:'256kb'}),async(req,res)=>{
 if(!sameOrigin(req))return res.status(403).json({ok:false});
 try{
 const actor=await sessionIdentity(req);
 if(actor?.kind!=='staff')return res.status(403).json({ok:false});
 const parsed=schema.safeParse(req.body);
 if(!parsed.success)return res.status(400).json({ok:false,error:'Invalid content fields'});
 const b=parsed.data;
 const result=await mutateDomainState(state=>{
 const staff=state.staffProfiles.find(s=>s.uid===actor.uid&&s.active);
 if(!staff)return {ok:false};
 if(b.cmsContent&&!hasStaffPermission(staff.roleCode,'manage_cms'))return {ok:false};
 if((b.gymPlans||b.sportsPlans)&&!hasStaffPermission(staff.roleCode,'manage_plans'))return {ok:false};
 if(b.gymPlans?.some(p=>!state.gymPlans.some(x=>x.id===p.id))||b.sportsPlans?.some(p=>!state.sportsPlans.some(x=>x.id===p.id)))return {ok:false};
 if(b.cmsContent)state.cmsContent={...state.cmsContent,...b.cmsContent,updatedAt:new Date().toISOString()};
 for(const p of b.gymPlans??[]){const target=state.gymPlans.find(x=>x.id===p.id)!;Object.assign(target,p);}
 for(const p of b.sportsPlans??[]){const target=state.sportsPlans.find(x=>x.id===p.id)!;Object.assign(target,p);}
 return {ok:true};
 });
 return res.status(result.ok?200:403).json(result);
 }catch{return res.status(503).json({ok:false});}
});
