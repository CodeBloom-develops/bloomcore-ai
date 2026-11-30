import {Monitor} from '../services/engine.ts';
import {handle} from '../controllers/api.ts';
import {providers} from '../services/providers.ts';
import {registryOperation,workerKeyManager} from '../services/worker-registry.ts';
import {Failure} from '../models/types.ts';
import type {Env,Limit} from '../models/types.ts';
const monitor=new Monitor();
// Preserve the existing class, binding, object name and quota storage during deployment.
export class Quota {
 state:any; env:Env;
 constructor(state:any,env:Env){this.state=state;this.env=env;}
 async fetch(r:Request){try{const path=new URL(r.url).pathname;const b=await r.json() as any;
 if(path.startsWith('/registry/'))return Response.json({data:await registryOperation(this.state.storage,this.env.APP_KEYS_JSON||'[]',path.slice('/registry/'.length),b)},{headers:{'Cache-Control':'no-store'}});
 if(path!=='/')return new Response(null,{status:404});
 const {id,rpm,rpd}=b;if(typeof id!=='string'||!/^[-a-z0-9_:]{1,100}$/.test(id)||id.startsWith('registry:')||!Number.isInteger(rpm)||!Number.isInteger(rpd)||rpm<1||rpd<1)throw new Failure(400,'Invalid quota request');
 const minute=Math.floor(Date.now()/60000),day=Math.floor(Date.now()/86400000);const ok=await this.state.storage.transaction(async(tx:any)=>{const x=await tx.get(id)||{minute,day,m:0,d:0};if(x.minute!==minute){x.minute=minute;x.m=0}if(x.day!==day){x.day=day;x.d=0}if(x.m>=rpm||x.d>=rpd)return false;x.m++;x.d++;await tx.put(id,x);return true});return Response.json({ok});
 }catch(e){const f=e instanceof Failure?e:new Failure(503,'Persistent storage unavailable');return Response.json({error:f.message},{status:f.status});}}
}
export default {async fetch(r:Request,env:Env&{QUOTA:any}){const stub=env.QUOTA.get(env.QUOTA.idFromName('installation'));const limit:Limit=async(id,rpm,rpd)=>{const x=await stub.fetch('https://quota.internal/',{method:'POST',body:JSON.stringify({id,rpm,rpd})});if(!x.ok)throw new Failure(503,'Quota unavailable');return (await x.json() as any).ok===true};return handle(r,env,providers(env,false),limit,false,monitor,workerKeyManager(stub))}};
