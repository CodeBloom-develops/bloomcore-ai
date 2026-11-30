import {Failure} from './types.ts';
import type {Mode,Task} from './types.ts';
import {digest} from '../services/access.ts';
export type KeyEntry={id:string;hash:string;tasks:Task[];modes:Mode[]};
export type PublicKey=Omit<KeyEntry,'hash'>;
export type IssuedKey={key:string;application:PublicKey};
type Maybe<T>=T|Promise<T>;
export type KeyManager={list:()=>Maybe<PublicKey[]>;create:(body:unknown)=>Maybe<IssuedKey>;revoke:(id:string)=>Maybe<void>;rotate:(id:string)=>Maybe<IssuedKey>;backup:()=>Maybe<KeyEntry[]>;lookup?:(hash:string)=>Promise<KeyEntry|undefined>};
export const validId=(id:unknown):id is string=>typeof id==='string'&&/^[a-z0-9_-]{1,40}$/.test(id)&&id!=='admin';
const tasks=['chat','translate','transcribe','speech'],modes=['local','cloud'];
const validSet=(v:unknown,allowed:string[])=>Array.isArray(v)&&v.length>0&&v.length<=allowed.length&&new Set(v).size===v.length&&v.every(x=>allowed.includes(x));
export const publicEntry=({id,tasks,modes}:KeyEntry)=>({id,tasks,modes});
export function parseRegistry(raw:string):KeyEntry[]{let rows:any;try{rows=JSON.parse(raw)}catch{throw new Failure(503,'Invalid application key registry')};if(!Array.isArray(rows)||rows.length>50||rows.some(x=>!x||!validId(x.id)||typeof x.hash!=='string'||!/^[a-f0-9]{64}$/.test(x.hash)||!validSet(x.tasks,tasks)||!validSet(x.modes,modes))||new Set(rows.map(x=>x.id)).size!==rows.length||new Set(rows.map(x=>x.hash)).size!==rows.length)throw new Failure(503,'Invalid application key registry');return rows.map(({id,hash,tasks,modes}:KeyEntry)=>({id,hash,tasks,modes}));}
export function validateCreate(body:unknown,cloudOnly=false):PublicKey{const b=body as any;if(!b||!validId(b.id)||!validSet(b.tasks,tasks)||!validSet(b.modes,modes)||(cloudOnly&&(b.modes.length!==1||b.modes[0]!=='cloud')))throw new Failure(400,cloudOnly?'Use a valid app ID, task permissions and cloud-only mode':'Use a valid app ID, processing mode and task permissions');return {id:b.id,tasks:b.tasks,modes:b.modes};}
export async function newSecret(){const key='bc_'+Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');return {key,hash:await digest(key)};}
