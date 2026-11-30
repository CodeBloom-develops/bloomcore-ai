import {DatabaseSync} from 'node:sqlite';
import {mkdirSync} from 'node:fs';
import {dirname} from 'node:path';
import type {Limit} from '../models/types.ts';
export function persistentQuota(file='.runtime/quota.sqlite',now=Date.now):Limit & {close:()=>void}{
 if(file!==':memory:')mkdirSync(dirname(file),{recursive:true});const db=new DatabaseSync(file);db.exec('PRAGMA busy_timeout=3000; CREATE TABLE IF NOT EXISTS quota (id TEXT PRIMARY KEY, minute INTEGER, day INTEGER, m INTEGER, d INTEGER)');
 const get=db.prepare('SELECT * FROM quota WHERE id=?'),put=db.prepare('INSERT OR REPLACE INTO quota VALUES (?,?,?,?,?)');
 const limit:Limit=async(id,rpm,rpd)=>{const t=now(),minute=Math.floor(t/60000),day=Math.floor(t/86400000);db.exec('BEGIN IMMEDIATE');try{const x=get.get(id) as any;const m=x?.minute===minute?Number(x.m):0,d=x?.day===day?Number(x.d):0;const ok=m<rpm&&d<rpd;if(ok)put.run(id,minute,day,m+1,d+1);db.exec('COMMIT');return ok}catch(e){db.exec('ROLLBACK');throw e}};
 return Object.assign(limit,{close:()=>db.close()});
}
