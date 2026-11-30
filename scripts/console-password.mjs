// Stop Node before editing .env. Never prints a secret.
import {readFileSync,writeFileSync,renameSync,unlinkSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
import {parseEnv} from 'node:util';
const raw=readFileSync('.env','utf8'), e=parseEnv(raw),re=/^DASHBOARD_PASSWORD[ \t]*=[^\r\n]*/gm,n=(raw.match(re)||[]).length;
if(n>1||(!n&&e.DASHBOARD_PASSWORD!==undefined))throw Error('Ambiguous password setting. Edit .env privately.');
if(e.DASHBOARD_PASSWORD&&!process.argv.includes('--rotate')){console.log('Existing console password preserved. Open .env privately. Use --rotate to replace it.');process.exit(0)}
const line='DASHBOARD_PASSWORD='+randomBytes(24).toString('hex'),next=n?raw.replace(re,line):raw.trimEnd()+'\n'+line+'\n',tmp='.env.console-'+randomBytes(8).toString('hex')+'.tmp';
try{writeFileSync(tmp,next,{mode:0o600,flag:'wx'});renameSync(tmp,'.env')}finally{try{unlinkSync(tmp)}catch{}}
console.log('Console password generated in ignored .env. Save it in your password manager. Restart Node; hosted password is unchanged until updated separately.');
