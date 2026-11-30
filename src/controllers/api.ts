import {Failure} from '../models/types.ts';
import type {Env,Provider,Limit,Input,Task} from '../models/types.ts';
import {runEngine,streamEngine,Monitor} from '../services/engine.ts';
import {providerTimeout} from '../services/providers.ts';
import {authenticate} from '../services/access.ts';
import type {KeyManager} from '../models/key-registry.ts';
import {dashboard} from '../views/dashboard.ts';
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers});
const bad=(message:string):never=>{throw new Failure(400,message)};
async function readBounded(r:Request,max:number){const reader=r.body?.getReader();if(!reader)bad('Missing body');let size=0;const chunks:Uint8Array[]=[];while(true){const {done,value}=await reader!.read();if(done)break;size+=value.length;if(size>max){await reader!.cancel();throw new Failure(413,'Request too large')}chunks.push(value)}const out=new Uint8Array(size);let pos=0;for(const c of chunks){out.set(c,pos);pos+=c.length}return out;}
const language=(v:unknown)=>typeof v==='string'&&/^[a-z]{2,3}(-[A-Za-z]{2,8})?$/.test(v);
export async function handle(r:Request,e:Env,list:Provider[],limit:Limit,local:boolean,monitor=new Monitor(),keys?:KeyManager){try{
 const path=new URL(r.url).pathname;
 if(r.method==='GET'&&path==='/')return new Response(dashboard,{headers:{...headers,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; media-src blob:; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"}});
 if(r.method==='GET'&&path==='/health')return reply({status:'ok',version:'0.4.0',runtime:local?'node':'worker'});
 const access=await authenticate(r.headers.get('Authorization')||'',e,keys?.lookup);
 if(path==='/v1/admin/keys'||path.startsWith('/v1/admin/keys/')){
  if(!access.admin)throw new Failure(403,'Administrator key required');
  if(!keys||(!local&&!keys.lookup))throw new Failure(501,'Key management is unavailable on this host');
  if(!await limit('admin:key-management',20,200))throw new Failure(429,'Key management request limit reached');
  if(r.method==='GET'&&path==='/v1/admin/keys')return reply({data:await keys.list()});
  if(r.method==='POST'&&path==='/v1/admin/keys'){if(!r.headers.get('Content-Type')?.startsWith('application/json'))bad('Use application/json');let b:unknown;try{b=JSON.parse(new TextDecoder().decode(await readBounded(r,4096)))}catch(err){if(err instanceof Failure)throw err;bad('Invalid JSON')};return reply(await keys.create(b),201)}
  if(r.method==='GET'&&path==='/v1/admin/keys/backup')return reply({format:'bloomcore-key-registry-v1',data:await keys.backup()});
  if(r.method==='POST'&&/^\/v1\/admin\/keys\/[a-z0-9_-]{1,40}\/rotate$/.test(path))return reply(await keys.rotate(path.split('/')[4]),201);
  if(r.method==='DELETE'&&path.startsWith('/v1/admin/keys/')){await keys.revoke(path.slice('/v1/admin/keys/'.length));return reply({revoked:true})}
  throw new Failure(405,'Method not allowed');
 }
 if(!access.admin&&!await limit('app:'+access.id,4,50))throw new Failure(429,'Application request limit reached');
 if(!await limit('gateway',10,200))throw new Failure(429,'Engine request limit reached');
 if(!access.admin&&path.startsWith('/v1/providers/'))throw new Failure(403,'Administrator key required');
 if(r.method==='GET'&&path==='/v1/models')return reply({object:'list',data:list.filter(p=>p.ready()&&access.modes.includes(p.mode)&&p.tasks.some(t=>access.tasks.includes(t))).map(p=>({id:p.id,object:'model',owned_by:p.mode,tasks:p.tasks.filter(t=>access.tasks.includes(t)),streaming:!!p.stream}))});
 if(r.method==='GET'&&path==='/v1/providers/health')return reply({scope:local?'process':'worker-isolate',data:list.map(p=>({id:p.id,mode:p.mode,configured:p.ready(),streaming:!!p.stream,timeout_ms:providerTimeout(e,p.id),...monitor.get(p.id),available:p.ready()&&monitor.available(p.id)}))});
 if(r.method==='POST'&&path==='/v1/providers/probe'){let b:any;try{b=JSON.parse(new TextDecoder().decode(await readBounded(r,2048)))}catch(err){if(err instanceof Failure)throw err;bad('Invalid JSON')};if(!b||!['local','cloud'].includes(b.mode)||typeof b.route!=='string'||(b.mode==='local'&&!local))bad('Specify a valid mode and route');if(b.mode==='cloud'&&e.CLOUD_FREE_CONFIRMED!=='true')throw new Failure(503,'Cloud mode disabled');if(!list.some(p=>p.id===b.route&&p.mode===b.mode&&p.tasks.includes('chat')&&p.ready()))bad('Probe requires a configured chat route');const result=await runEngine(list,limit,'chat',{mode:b.mode,route:b.route,maxTokens:128,messages:[{role:'user',content:'Reply with only the word OK.'}]},monitor);return reply({status:'ok',provider:result.provider,latency_ms:result.latency_ms});}
 const routes:Record<string,Task>={'/v1/chat/completions':'chat','/v1/translate':'translate','/v1/audio/transcriptions':'transcribe','/v1/audio/speech':'speech'};
 if(r.method!=='POST'||!routes[path])throw new Failure(404,'Not found');const task=routes[path];
 let b:any;let audio:Blob|undefined;
 if(task==='transcribe'){const bytes=await readBounded(r,5*1024*1024);const type=r.headers.get('Content-Type')||'';if(!['audio/wav','audio/mpeg','audio/webm'].includes(type))bad('Send raw WAV, MP3 or WebM audio');audio=new Blob([bytes],{type});if(!audio.size)bad('Empty audio');b={mode:new URL(r.url).searchParams.get('mode'),profile:new URL(r.url).searchParams.get('profile'),route:new URL(r.url).searchParams.get('route')};}
 else {try{b=JSON.parse(new TextDecoder().decode(await readBounded(r,32768)))}catch(err){if(err instanceof Failure)throw err;bad('Invalid JSON')}if(!b||typeof b!=='object'||Array.isArray(b))bad('Expected object')}
 const mode=b.mode||(local?'local':'cloud');if(mode!=='local'&&mode!=='cloud')bad('Invalid mode');if(mode==='local'&&!local)bad('Local mode is not available on this host');if(!access.tasks.includes(task)||!access.modes.includes(mode))throw new Failure(403,'Application key does not permit this task or mode');if(mode==='cloud'&&e.CLOUD_FREE_CONFIRMED!=='true')throw new Failure(503,'Cloud mode disabled until free account settings are confirmed');
 if(b.stream!=null&&typeof b.stream!=='boolean')bad('stream must be boolean');if(b.stream&&task!=='chat')bad('Streaming is available for chat only');if(b.model&&b.model!=='bloomcore')bad('Use model bloomcore; use route for manual selection');
 const profile=b.profile??'fast';if(!['fast','balanced','advanced'].includes(profile))bad('Invalid profile');const route=b.route||undefined;if(route&&(typeof route!=='string'||!list.some(p=>p.id===route&&p.mode===mode&&p.tasks.includes(task)&&p.ready()&&(!b.stream||p.stream))))bad('Route unavailable for selected mode, task or streaming');
 const maxTokens=b.max_tokens??256;if(!Number.isInteger(maxTokens)||maxTokens<16||maxTokens>512)bad('max_tokens must be 16–512');
 const i:Input={mode,maxTokens,audio,profile,route};
 if(task==='chat'){if(!Array.isArray(b.messages)||!b.messages.length||b.messages.length>16||b.messages.some((m:any)=>!m||!['system','user','assistant'].includes(m.role)||typeof m.content!=='string'||!m.content.trim())||b.messages.reduce((n:number,m:any)=>n+m.content.length,0)>8000)bad('Provide 1–16 messages, maximum 8000 characters total');i.messages=b.messages.map((m:any)=>({role:m.role,content:m.content}));}
 if(task==='translate'||task==='speech'){if(typeof b.text!=='string'||!b.text.trim()||b.text.length>(task==='translate'?1200:mode==='cloud'?200:500))bad('Invalid text length');i.text=b.text;}
 if(task==='translate'){if(!language(b.source)||!language(b.target))bad('Use explicit source and target language codes');i.source=b.source;i.target=b.target;}
 if(b.stream){const iter=streamEngine(list,limit,i,monitor);const enc=new TextEncoder();const body=new ReadableStream<Uint8Array>({async pull(c){try{const n=await iter.next();if(n.done){c.close();return}c.enqueue(enc.encode('data: '+JSON.stringify(n.value)+'\n\n'));}catch(err){const f=err instanceof Failure?err:new Failure(500,'Stream failed');c.enqueue(enc.encode('data: '+JSON.stringify({type:'error',status:f.status,message:f.message})+'\n\n'));c.close();}},async cancel(){await iter.return(undefined)}});return new Response(body,{headers:{...headers,'Content-Type':'text/event-stream; charset=utf-8','X-Accel-Buffering':'no'}});}
 const result=await runEngine(list,limit,task,i,monitor);
 if(result.audio)return new Response(result.audio,{headers:{...headers,'Content-Type':result.mime||'audio/wav','X-Bloom-Provider':result.provider,'X-Bloom-Latency-Ms':String(result.latency_ms)}});
 if(task==='chat')return reply({id:crypto.randomUUID(),object:'chat.completion',created:Math.floor(Date.now()/1000),model:result.model,choices:[{index:0,message:{role:'assistant',content:result.text},finish_reason:'stop'}],provider:result.provider,attempts:result.attempts,latency_ms:result.latency_ms,usage:result.usage});
 return reply({[task==='translate'?'translation':'text']:result.text,model:result.model,provider:result.provider,attempts:result.attempts,latency_ms:result.latency_ms});
 }catch(err){const f=err instanceof Failure?err:new Failure(500,'Internal error');return reply({error:{message:f.message,status:f.status}},f.status)}}
