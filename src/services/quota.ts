import type {Limit} from '../models/types.ts';
export function memoryQuota(now=()=>Date.now()):Limit {
 const counts=new Map<string,{minute:number,day:number,m:number,d:number}>();
 return async(id,rpm,rpd)=>{const t=now(),minute=Math.floor(t/60000),day=Math.floor(t/86400000);let x=counts.get(id)||{minute,day,m:0,d:0};if(x.minute!==minute){x.minute=minute;x.m=0}if(x.day!==day){x.day=day;x.d=0}counts.set(id,x);if(x.m>=rpm||x.d>=rpd)return false;x.m++;x.d++;return true;};
}
