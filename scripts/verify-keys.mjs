// No provider calls. Uses temporary scoped key, then revokes it.
import {readFileSync} from 'node:fs';import {parseEnv} from 'node:util';import {randomBytes} from 'node:crypto';
const e=parseEnv(readFileSync('.env','utf8'));const base=new URL(process.env.BLOOM_VERIFY_URL||'http://127.0.0.1:'+(e.PORT||8017));if(base.username||base.password||base.pathname!=='/'||base.search||base.hash||!(base.protocol==='https:'||base.protocol==='http:'&&base.hostname==='127.0.0.1'))throw Error('Use an HTTPS or loopback origin only');
const admin=e.ENGINE_API_KEY;if(!admin||admin.length<32)throw Error('Missing engine key');const id='verify-'+randomBytes(8).toString('hex');let created=false,passed=0;
async function call(path,key,method='GET',body){return fetch(new URL(path,base),{method,headers:{...(key?{Authorization:'Bearer '+key}:{}),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,redirect:'error',signal:AbortSignal.timeout(20000)});}
function check(name,condition){if(!condition)throw Error(name+' FAILED (check quota, server version, or authentication)');console.log('PASS '+name);passed++;}
try{
 const health=await(await call('/health')).json();check('Version 0.4.1',health.version==='0.4.1');
 check('Unauthenticated key management rejected',(await call('/v1/admin/keys')).status===401);
 const r=await call('/v1/admin/keys',admin,'POST',{id,tasks:['chat'],modes:[health.runtime==='worker'?'cloud':'local']});created=r.status===201;check('Create temporary key',created);const d=await r.json();check('One-time secret format',/^bc_[a-f0-9]{64}$/.test(d.key));
 const rows=await(await call('/v1/admin/keys',admin)).json();check('Redacted key listing',rows.data?.some(x=>x.id===id&&!('hash' in x)&&!('key' in x))&&!JSON.stringify(rows).includes(d.key));
 check('Scoped key authenticates',(await call('/v1/models',d.key)).status===200);
 check('Scoped key cannot manage keys',(await call('/v1/admin/keys',d.key)).status===403);
 const rr=await call('/v1/admin/keys/'+id+'/rotate',admin,'POST');check('Rotate key',rr.status===201);const next=await rr.json();check('Old key rejected',(await call('/v1/models',d.key)).status===401);check('Replacement key works',(await call('/v1/models',next.key)).status===200);
 check('Revoke key',(await call('/v1/admin/keys/'+id,admin,'DELETE')).status===200);created=false;check('Revoked key rejected',(await call('/v1/models',next.key)).status===401);
 console.log('PASS:',passed,'FAIL: 0 — no provider inference requested.');
}catch(err){console.error(err.message);process.exitCode=1;}finally{if(created){try{if(!(await call('/v1/admin/keys/'+id,admin,'DELETE')).ok)throw Error();}catch{console.error('Cleanup incomplete: revoke '+id+' from the administrator console.');process.exitCode=1;}}}
