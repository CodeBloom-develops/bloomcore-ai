import { existsSync,readFileSync,writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { parseEnv } from 'node:util';
if(existsSync('.env')){console.log('Existing .env preserved. Edit it with notepad .env.');process.exit(0)}
const root=join(homedir(),'CodeBloom-AI-Resources');const old=join(root,'cloud-api-keys.env');const src=existsSync(old)?parseEnv(readFileSync(old,'utf8')):{};const keys=['GEMINI_API_KEY','GROQ_API_KEY','OPENROUTER_API_KEY','CLOUDFLARE_ACCOUNT_ID','CLOUDFLARE_API_TOKEN'];
const python=join(root,'whisper-env','Scripts','python.exe');
const env={PORT:'8017',DASHBOARD_PASSWORD:randomBytes(24).toString('hex'),ENGINE_API_KEY:randomBytes(32).toString('hex'),CLOUD_FREE_CONFIRMED:'false',ENABLE_CLOUD_TRANSLATION:'false',ENABLE_CLOUD_AUDIO:'false',WHISPER_PYTHON:existsSync(python)?python:'',...Object.fromEntries(keys.map(k=>[k,src[k]||'']))};
const lines=Object.entries(env).map(([k,v])=>{if(/[\r\n']/.test(v))throw Error('Unsupported character in configuration; create .env manually');return k+"='"+v+"'"});
writeFileSync('.env',lines.join('\n')+'\n',{flag:'wx',mode:0o600});
console.log('Private .env created. Existing credentials imported if available. Cloud calls remain disabled. Open notepad .env privately; no secrets printed.');
