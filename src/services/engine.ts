import {Failure} from '../models/types.ts';
import type {Provider,Task,Input,Limit,Profile,Output} from '../models/types.ts';
export const profiles:Record<Profile, string[]>={
 fast:['ollama-1.5b','ollama-3b','ollama-7b','gemini','groq-qwen','cf-llama','groq-20b','openrouter','cf-qwen','groq-120b'],
 balanced:['ollama-3b','ollama-1.5b','ollama-7b','groq-qwen','gemini','groq-20b','cf-qwen','cf-llama','openrouter','groq-120b'],
 advanced:['ollama-7b','ollama-3b','ollama-1.5b','groq-120b','cf-qwen','groq-20b','gemini','groq-qwen','openrouter','cf-llama']
};
export type Metric={successes:number,failures:number,lastLatencyMs:number|null,lastStatus:string,cooldownUntil:number};
export class Monitor {
 private values=new Map<string,Metric>();
 private cooldownMs:number; private now:()=>number; constructor(cooldownMs=30000,now=Date.now){this.cooldownMs=cooldownMs;this.now=now}
 get(id:string):Metric{return this.values.get(id)||{successes:0,failures:0,lastLatencyMs:null,lastStatus:'untested',cooldownUntil:0}}
 available(id:string){return this.get(id).cooldownUntil<=this.now()}
 record(id:string,ms:number,error?:unknown){const x={...this.get(id),lastLatencyMs:ms};if(error){x.failures++;x.lastError=error instanceof Failure?error.message:'Unexpected provider error';x.lastStatus=error instanceof Failure?'http-'+error.status:'error';if(error instanceof Failure&&error.retryable)x.cooldownUntil=this.now()+this.cooldownMs;}else{x.successes++;delete x.lastError;x.lastStatus='ok';x.cooldownUntil=0}this.values.set(id,x)}
}
export function candidates(list:Provider[],task:Task,input:Input,monitor?:Monitor,stream=false){
 const order=profiles[input.profile||'fast'];
 const rank=(p:Provider)=>{if(task==='translate'&&['libretranslate','cf-m2m100'].includes(p.id))return -1;const n=order.indexOf(p.id);return n<0?100:n};
 return list.filter(p=>p.mode===input.mode&&p.tasks.includes(task)&&p.ready()&&(!input.route||p.id===input.route)&&(!stream||!!p.stream)&&(!monitor||monitor.available(p.id))).sort((a,b)=>rank(a)-rank(b));
}
async function reserve(p:Provider,limit:Limit,task:Task){const bucket=p.id.startsWith('groq-')?(task==='transcribe'?'groq-audio':task==='speech'?'groq-tts':'groq-chat'):p.id.startsWith('cf-')?'cloudflare':p.id;const caps:Record<string,[number,number]>={gemini:[3,15],openrouter:[2,15],'groq-chat':[3,50],'groq-audio':[2,20],'groq-tts':[1,10],cloudflare:[3,30]};const [rpm,rpd]=caps[bucket]||[4,200];return limit(bucket,rpm,rpd)}
export async function runEngine(list:Provider[],limit:Limit,task:Task,input:Input,monitor?:Monitor){
 const attempts:string[]=[],start=Date.now();
 for(const p of candidates(list,task,input,monitor)){
  if(attempts.length>=6)break;if(!await reserve(p,limit,task))continue;
  attempts.push(p.id);const t=Date.now();
  try{const output=await p.run(task,input);monitor?.record(p.id,Date.now()-t);return {...output,provider:p.id,attempts,latency_ms:Date.now()-start}}catch(e){monitor?.record(p.id,Date.now()-t,e);if(!(e instanceof Failure)||!e.retryable)throw e;if(input.route)throw new Failure(503,'No eligible provider: '+p.id+' — '+e.message);}
 }
 throw new Failure(503,'No eligible provider available. Check configuration or retry later.');
}
// A stream may fail over only before any visible text has been emitted.
export async function* streamEngine(list:Provider[],limit:Limit,input:Input,monitor?:Monitor){
 const attempts:string[]=[],start=Date.now();
 for(const p of candidates(list,'chat',input,monitor,true)){
  if(attempts.length>=6)break;if(!await reserve(p,limit,'chat'))continue;
  attempts.push(p.id);let emitted=false;const t=Date.now();
  try{for await(const chunk of p.stream!(input)){if(chunk){emitted=true;yield {type:'delta',text:chunk,provider:p.id}}}if(!emitted)throw new Failure(502,'Empty stream',true);monitor?.record(p.id,Date.now()-t);yield {type:'done',provider:p.id,attempts,latency_ms:Date.now()-start};return}catch(e){monitor?.record(p.id,Date.now()-t,e);if(emitted||!(e instanceof Failure)||!e.retryable)throw e;}
 }
 throw new Failure(503,'No eligible streaming provider available.');
}
