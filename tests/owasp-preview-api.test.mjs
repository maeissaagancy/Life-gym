import { test, expect } from 'bun:test';
import { lifeGymApiPlugin } from '../src/server/apiPlugin.ts';

test('whole-state preview API rejects production, disabled preview and external requests', async () => {
  let middleware;
  lifeGymApiPlugin().configureServer({middlewares:{use(fn){middleware=fn;}}});
  const keys=['NODE_ENV','LIFEGYM_ENABLE_LOCAL_PREVIEW_API'];
  const previous=Object.fromEntries(keys.map(key=>[key,process.env[key]]));
  const scenarios=[
    {env:'production',enabled:'true',host:'localhost:3000',peer:'127.0.0.1',url:'/api/state',method:'GET'},
    {env:'development',enabled:'false',host:'localhost:3000',peer:'127.0.0.1',url:'/api/state',method:'GET'},
    {env:'development',enabled:'true',host:'example.test',peer:'127.0.0.1',url:'/api/state',method:'GET'},
    {env:'development',enabled:'true',host:'localhost:3000',peer:'192.0.2.1',url:'/api/state',method:'GET'},
    {env:'development',enabled:'true',host:'localhost:3000',peer:'127.0.0.1',url:'/api/state/restore',method:'POST',origin:'https://example.test'},
  ];
  try {
    for(const s of scenarios){
      process.env.NODE_ENV=s.env;
      process.env.LIFEGYM_ENABLE_LOCAL_PREVIEW_API=s.enabled;
      const headers=new Map();
      let payload;
      const req={url:s.url,method:s.method,headers:{host:s.host,origin:s.origin},socket:{remoteAddress:s.peer}};
      const res={statusCode:200,setHeader(k,v){headers.set(k.toLowerCase(),v);},end(v){payload=JSON.parse(v);}};
      await middleware(req,res,()=>{throw new Error('Unexpected fallthrough');});
      expect(res.statusCode).toBe(403);
      expect(payload.ok).toBe(false);
      expect(payload.state).toBeUndefined();
      expect(headers.get('cache-control')).toBe('no-store');
    }
  } finally {
    for(const key of keys){if(previous[key]===undefined)delete process.env[key];else process.env[key]=previous[key];}
  }
});
