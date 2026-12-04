export type SessionActor={uid:string;kind:'member'|'staff'};
async function request(path:string,body?:unknown){
 const res=await fetch(path,{method:body===undefined?'GET':'POST',credentials:'same-origin',cache:'no-store',headers:body===undefined?{}:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
 if(!res.ok)throw new Error('Session request rejected');
 return res.json();
}
export async function currentSession():Promise<SessionActor|null>{
 try{const result=await request('/api/session/me');return result.ok?result.actor:null;}catch{return null;}
}
export async function signIn(email:string,password:string):Promise<SessionActor>{
 const result=await request('/api/session/login',{email,password});
 if(!result.ok||!result.actor)throw new Error('Invalid credentials');
 return result.actor;
}
export async function signOut():Promise<void>{await request('/api/session/logout',{});}

export type LoginResult={status:'authenticated';actor:SessionActor}|{status:'mfa';challengeId:string};
export async function beginLogin(email:string,password:string):Promise<LoginResult>{
 const result=await request('/api/session/login',{email,password});
 const challenge=result.mfaRequired?result:result.actor;
 if(challenge?.mfaRequired===true&&typeof challenge.challengeId==='string')return {status:'mfa',challengeId:challenge.challengeId};
 if(result.ok&&result.actor?.uid&&['member','staff'].includes(result.actor.kind))return {status:'authenticated',actor:result.actor};
 throw new Error('Invalid credentials');
}
export async function verifyStaffMfa(challengeId:string,code:string):Promise<SessionActor>{
 const result=await request('/api/session/mfa',{challengeId,code});
 if(!result.ok||result.actor?.kind!=='staff'||!result.actor.uid)throw new Error('Verification failed');
 return result.actor;
}
export type RegistrationInput={fullName:string;nationalId:string;phoneLocalOrE164:string;email:string;calendarType:'gregorian'|'hijri';birthDateOriginal:string;password:string;confirmPassword:string};
async function challengeRequest(path:string,body:unknown):Promise<string>{
 const result=await request(path,body);
 if(!result.ok||typeof result.challengeId!=='string')throw new Error('Challenge unavailable');
 return result.challengeId;
}
async function complete(path:string,body:unknown):Promise<void>{
 const result=await request(path,body);if(!result.ok)throw new Error('Verification failed');
}
export const registerMember=(input:RegistrationInput)=>challengeRequest('/api/session/register',input);
export const resendRegistration=(email:string)=>challengeRequest('/api/session/register/resend',{email});
export const verifyRegistration=(challengeId:string,code:string)=>complete('/api/session/register/verify',{challengeId,code});
export const requestPasswordReset=(email:string)=>challengeRequest('/api/session/reset/request',{email});
export const completePasswordReset=(challengeId:string,code:string,password:string)=>complete('/api/session/reset/complete',{challengeId,code,password});
export const requestMemberSetup=(email:string)=>challengeRequest('/api/session/setup/request',{email});
export const completeMemberSetup=(challengeId:string,code:string,password:string)=>complete('/api/session/setup/complete',{challengeId,code,password});
