import {readFileSync,writeFileSync,renameSync,unlinkSync} from 'node:fs';
import {randomBytes,createHash} from 'node:crypto';
import {parseEnv} from 'node:util';
import {Failure} from '../models/types.ts';
import type {Env,Mode,Task} from '../models/types.ts';
export type KeyEntry={id:string;hash:string;tasks:Task[];modes:Mode[]};
export type KeyManager={list:()=>Omit<KeyEntry,'hash'>[];create:(body:unknown)=>{key:string;application:Omit<KeyEntry,'hash'>};revoke:(id:string)=>void};
const validId=(id:unknown):id is string=>typeof id==='string'&&/^[a-z0-9_-]{1,40}$/.test(id)&&id!=='admin';
const tasks=['chat','translate','transcribe','speech'];const modes=['local','cloud'];
const validSet=(v:unknown,allowed:string[])=>Array.isArray(v)&&v.length>0&&v.length<=allowed.length&&new Set(v).size===v.length&&v.every(x=>allowed.includes(x));
function parse(raw:string):KeyEntry[]{let rows:any;try{rows=JSON.parse(raw)}catch{throw new Failure(503,'Invalid application key registry')};if(!Array.isArray(rows)||rows.length>50||rows.some(x=>!x||!validId(x.id)||typeof x.hash!=='string'||!/^[a-f0-9]{64}$/.test(x.hash)||!validSet(x.tasks,tasks)||!validSet(x.modes,modes))||new Set(rows.map(x=>x.id)).size!==rows.length)throw new Failure(503,'Invalid application key registry');return rows}
const publicEntry=({id,tasks,modes}:KeyEntry)=>({id,tasks,modes});
export function localKeyManager(env:Env,file='.env'):KeyManager{
 function read(){const raw=readFileSync(file,'utf8');const value=parseEnv(raw).APP_KEYS_JSON||'[]';const entries=parse(value);if(JSON.stringify(entries)!==JSON.stringify(parse(env.APP_KEYS_JSON||'[]')))throw new Failure(409,'Key registry changed outside the server. Restart BloomCore before managing keys.');return {raw,entries}}
 function save(raw:string,entries:KeyEntry[]){const re=/^APP_KEYS_JSON[ \t]*=[^\r\n]*/gm;const count=(raw.match(re)||[]).length;if(count>1||(!count&&parseEnv(raw).APP_KEYS_JSON!==undefined))throw new Failure(503,'Unsupported or duplicate key configuration');const value=JSON.stringify(entries),line="APP_KEYS_JSON='"+value+"'";const next=count?raw.replace(re,line):raw.trimEnd()+'\n'+line+'\n';const tmp=file+'.keys-'+randomBytes(8).toString('hex')+'.tmp';try{writeFileSync(tmp,next,{flag:'wx',mode:0o600});renameSync(tmp,file)}finally{try{unlinkSync(tmp)}catch{}}env.APP_KEYS_JSON=value;}
 return {list(){return read().entries.map(publicEntry)},create(body){const b=body as any;if(!b||!validId(b.id)||!validSet(b.tasks,tasks)||!validSet(b.modes,modes))throw new Failure(400,'Use a valid app ID, processing mode and task permissions');const {raw,entries}=read();if(entries.some(x=>x.id===b.id))throw new Failure(409,'App ID already exists. Revoke its key before creating another.');if(entries.length>=50)throw new Failure(409,'Application key limit reached');const key='bc_'+randomBytes(32).toString('hex');const row:KeyEntry={id:b.id,hash:createHash('sha256').update(key).digest('hex'),tasks:b.tasks,modes:b.modes};save(raw,[...entries,row]);return {key,application:publicEntry(row)}},revoke(id){if(!validId(id))throw new Failure(400,'Invalid app ID');const {raw,entries}=read();if(!entries.some(x=>x.id===id))throw new Failure(404,'Application key not found');save(raw,entries.filter(x=>x.id!==id));}};
}
