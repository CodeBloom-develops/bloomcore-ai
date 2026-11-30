import {Monitor} from '../services/engine.ts';
const monitor=new Monitor();
import {handle} from '../controllers/api.ts';
import {providers} from '../services/providers.ts';
import type {Env,Limit} from '../models/types.ts';
// One Durable Object serializes counters for this installation, across isolates.
export class Quota {
 state:any;
 constructor(state:any){this.state=state;}
 async fetch(r:Request){const {id,rpm,rpd}=await r.json() as any;const minute=Math.floor(Date.now()/60000),day=Math.floor(Date.now()/86400000);const ok=await this.state.storage.transaction(async(tx:any)=>{const x=await tx.get(id)||{minute,day,m:0,d:0};if(x.minute!==minute){x.minute=minute;x.m=0}if(x.day!==day){x.day=day;x.d=0}if(x.m>=rpm||x.d>=rpd)return false;x.m++;x.d++;await tx.put(id,x);return true});return Response.json({ok});}
}
export default {async fetch(r:Request,env:Env&{QUOTA:any}){const limit:Limit=async(id,rpm,rpd)=>{const stub=env.QUOTA.get(env.QUOTA.idFromName('installation'));const x=await stub.fetch('https://quota.internal/',{method:'POST',body:JSON.stringify({id,rpm,rpd})});if(!x.ok)throw Error('Quota unavailable');return (await x.json() as any).ok===true};return handle(r,env,providers(env,false),limit,false,monitor)}};
