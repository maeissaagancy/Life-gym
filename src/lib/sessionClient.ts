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
