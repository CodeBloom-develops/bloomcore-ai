// Targeted BloomCore AI v0.2.0 repair. Run from project root with server stopped.
import {readFileSync,writeFileSync,mkdtempSync,copyFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const changes=[
 ['src/views/dashboard.ts',"const h=()=>({Authorization:'Bearer '+$('key').value});", "const h=()=>{const k=$('key').value.trim();if(k.length<32||!Array.from(k).every(c=>c.charCodeAt(0)>=33&&c.charCodeAt(0)<=126))throw Error('Invalid engine key. Copy ENGINE_API_KEY from your local .env file, not the masked dots.');return {Authorization:'Bearer '+k}};"],
 ['src/services/providers.ts',"export function providerTimeout(e:Env,id:string){const defaults", "export function providerTimeout(e:Env,id:string){if(id==='faster-whisper')return Math.min(600000,Math.max(1000,Number(e.TIMEOUT_FASTER_WHISPER_MS)||180000));const defaults"]
];
const files=changes.map(([path,old,next])=>{const src=readFileSync(path,'utf8');if(src.includes(next))return {path,src,updated:src};if(src.split(old).length!==2)throw Error('Expected v0.2.0 source not found in '+path+'; no changes made');return {path,src,updated:src.replace(old,next)}});
const pending=files.filter(f=>f.src!==f.updated);if(!pending.length){console.log('Both repairs already installed.');process.exit(0)}
const backup=mkdtempSync(join(tmpdir(),'bloomcore-repair-'));for(const f of pending)copyFileSync(f.path,join(backup,f.path.split('/').pop()));
try{for(const f of pending)writeFileSync(f.path,f.updated)}catch(e){for(const f of pending)copyFileSync(join(backup,f.path.split('/').pop()),f.path);throw e}
console.log('Repaired key validation and Faster Whisper timeout display. Backups: '+backup);console.log('No changes to .env, credentials or Git configuration. Run npm test next.');
