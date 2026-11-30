import {Failure} from '../models/types.ts';
import {parseRegistry,publicEntry,validId,validateCreate,newSecret} from '../models/key-registry.ts';
import type {KeyEntry,KeyManager} from '../models/key-registry.ts';
// Storage is the existing installation Durable Object; the registry key cannot collide with quota IDs.
const KEY='registry:v1';
export async function registryOperation(storage:any,seed:string,op:string,body:any){
 // Generate secrets outside the transaction so retries do not issue different secrets.
 const secret=op==='create'||op==='rotate'?await newSecret():undefined;
 const input=op==='create'?validateCreate(body,true):undefined;
 if((op==='rotate'||op==='revoke')&&!validId(body?.id))throw new Failure(400,'Invalid app ID');
 if(!['create','rotate','revoke','list','backup','lookup'].includes(op))throw new Failure(404,'Unknown registry operation');
 return storage.transaction(async(tx:any)=>{
  let rows:KeyEntry[]|undefined=await tx.get(KEY);
  if(rows===undefined){rows=parseRegistry(seed);await tx.put(KEY,rows);}
  if(op==='list')return rows.map(publicEntry);
  if(op==='backup')return rows;
  if(op==='lookup')return rows.find(x=>x.hash===body?.hash)||null;
  if(op==='create'){
   if(rows.length>=50||rows.some(x=>x.id===input!.id))throw new Failure(409,'Application ID already exists or key limit reached');
   const row={...input!,hash:secret!.hash};await tx.put(KEY,[...rows,row]);return {key:secret!.key,application:publicEntry(row)};
  }
  const old=rows.find(x=>x.id===body.id);if(!old)throw new Failure(404,'Application key not found');
  if(op==='revoke'){await tx.put(KEY,rows.filter(x=>x.id!==old.id));return {revoked:true};}
  const row={...old,hash:secret!.hash};await tx.put(KEY,rows.map(x=>x.id===row.id?row:x));return {key:secret!.key,application:publicEntry(row)};
 });
}
export function workerKeyManager(stub:any):KeyManager{
 async function call(op:string,body?:unknown){const r=await stub.fetch('https://quota.internal/registry/'+op,{method:'POST',body:JSON.stringify(body??{})});const d=await r.json();if(!r.ok)throw new Failure(r.status,d.error||'Registry unavailable');return d.data;}
 return {list:()=>call('list'),create:b=>call('create',b),rotate:id=>call('rotate',{id}),revoke:id=>call('revoke',{id}),backup:()=>call('backup'),lookup:async hash=>(await call('lookup',{hash}))||undefined};
}
