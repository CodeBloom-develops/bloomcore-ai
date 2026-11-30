import test from 'node:test';import assert from 'node:assert/strict';
import worker,{Quota} from '../src/adapters/worker.ts';import {digest} from '../src/services/access.ts';
import {providers} from '../src/services/providers.ts';
const admin='a'.repeat(64);const legacy='b'.repeat(64);
// A serialized in-memory storage double. Reinstantiating the DO uses the same persisted records.
function fixture(seed='[]'){
 const records=new Map<string,any>();let tail=Promise.resolve();
 const storage={transaction(fn:any){const result=tail.then(async()=>{const snapshot=new Map(structuredClone([...records]));const tx={get:async(k:string)=>structuredClone(snapshot.get(k)),put:async(k:string,v:any)=>{snapshot.set(k,structuredClone(v))}};const out=await fn(tx);records.clear();for(const [k,v] of snapshot)records.set(k,v);return out});tail=result.then(()=>{},()=>{});return result}};
 const env:any={ENGINE_API_KEY:admin,APP_KEYS_JSON:seed,CLOUD_FREE_CONFIRMED:'false'};
 let object=new Quota({storage},env);env.QUOTA={idFromName:()=>0,get:()=>({fetch:(url:string,init:any)=>object.fetch(new Request(url,init))})};
 const call=(path:string,key=admin,method='GET',body?:unknown)=>worker.fetch(new Request('https://example.invalid'+path,{method,headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)}),env);
 return {records,env,call,restart(){object=new Quota({storage},env)}};
}
const payload={id:'intervia',tasks:['chat'],modes:['cloud']};
test('hosted keys issue once, persist across object restart, and rotate/revoke immediately',async()=>{
 const f=fixture();const r=await f.call('/v1/admin/keys',admin,'POST',payload);assert.equal(r.status,201);assert.equal(r.headers.get('Cache-Control'),'no-store');const d=await r.json();assert.match(d.key,/^bc_[a-f0-9]{64}$/);assert.ok(!JSON.stringify([...f.records]).includes(d.key));
 f.restart();assert.equal((await f.call('/v1/models',d.key)).status,200);assert.deepEqual((await(await f.call('/v1/admin/keys')).json()).data,[payload]);
 const next=await(await f.call('/v1/admin/keys/intervia/rotate',admin,'POST')).json();assert.notEqual(next.key,d.key);assert.equal((await f.call('/v1/models',d.key)).status,401);assert.equal((await f.call('/v1/models',next.key)).status,200);
 assert.equal((await f.call('/v1/admin/keys/intervia',admin,'DELETE')).status,200);f.restart();assert.equal((await f.call('/v1/models',next.key)).status,401);
});
test('legacy seed imported once; revoked seed cannot return after redeploy',async()=>{
 const seed=JSON.stringify([{...payload,hash:await digest(legacy)}]);const f=fixture(seed);assert.equal((await f.call('/v1/models',legacy)).status,200);await f.call('/v1/admin/keys/intervia',admin,'DELETE');f.restart();assert.equal((await f.call('/v1/models',legacy)).status,401);assert.deepEqual((await(await f.call('/v1/admin/keys')).json()).data,[]);
});
test('hosted key manager is admin-only and cloud-only; duplicate IDs atomic',async()=>{
 const f=fixture();assert.equal((await f.call('/v1/admin/keys','invalid')).status,401);assert.equal((await f.call('/v1/admin/keys',admin,'POST',{...payload,modes:['local']})).status,400);
 const rs=await Promise.all([f.call('/v1/admin/keys',admin,'POST',payload),f.call('/v1/admin/keys',admin,'POST',payload)]);assert.deepEqual(rs.map(x=>x.status).sort(),[201,409]);const key=(await rs.find(x=>x.status===201)!.json()).key;assert.equal((await f.call('/v1/admin/keys',key)).status,403);assert.equal((await f.call('/v1/admin/keys/backup',key)).status,403);assert.equal((await f.call('/v1/translate',key,'POST',{mode:'cloud',text:'hello',source:'en',target:'fr'})).status,403);
 assert.equal((await f.call('/v1/chat/completions',key,'POST',{mode:'local',messages:[{role:'user',content:'hi'}]})).status,400);const backup=await(await f.call('/v1/admin/keys/backup')).json();assert.equal(backup.data[0].hash,await digest(key));assert.ok(!JSON.stringify(backup).includes(key));
});
test('cloud quotas persist and app rotation cannot reset the app ID counter',async()=>{const f=fixture();const d=await(await f.call('/v1/admin/keys',admin,'POST',payload)).json();for(let i=0;i<4;i++)assert.equal((await f.call('/v1/models',d.key)).status,200);assert.equal((await f.call('/v1/models',d.key)).status,429);const next=await(await f.call('/v1/admin/keys/intervia/rotate',admin,'POST')).json();f.restart();assert.equal((await f.call('/v1/models',next.key)).status,429);});
test('optional audio flags override legacy switch independently',()=>{const env={CLOUD_FREE_CONFIRMED:'true',GROQ_API_KEY:'fake',ENABLE_CLOUD_AUDIO:'false',ENABLE_CLOUD_TRANSCRIPTION:'true',ENABLE_CLOUD_TTS:'false'};const p=providers(env,false);assert.equal(p.find(x=>x.id==='groq-whisper')!.ready(),true);assert.equal(p.find(x=>x.id==='groq-tts')!.ready(),false);});
test('Groq speech refuses malformed WAV output',async()=>{const original=globalThis.fetch;try{globalThis.fetch=async()=>new Response('not wave');const p=providers({CLOUD_FREE_CONFIRMED:'true',GROQ_API_KEY:'fake',ENABLE_CLOUD_TTS:'true'},false).find(x=>x.id==='groq-tts')!;await assert.rejects(()=>p.run('speech',{mode:'cloud',text:'hello',maxTokens:32}),/Invalid provider WAV/)}finally{globalThis.fetch=original}});
