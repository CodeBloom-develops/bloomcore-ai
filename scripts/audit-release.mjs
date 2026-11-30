// Review staged filenames and common credential patterns without displaying secret values.
import {spawnSync} from 'node:child_process';
const git=(args)=>{const r=spawnSync('git',args,{encoding:'utf8',maxBuffer:20*1024*1024});if(r.status!==0)throw Error('Git audit failed; initialise repository and stage intended files first');return r.stdout};
const files=git(['diff','--cached','--name-only','-z','--diff-filter=ACMR']).split('\0').filter(Boolean);let fail=0;
for(const f of files){if(/(^|\/)(\.env(?!\.example$)|\.runtime|\.cloud-secrets\.json|cloud-api-keys\.env|credentials|whisper-env|node_modules|backups)(\/|$)|\.(pem|key|sqlite3?|wav|mp3|webm)$/i.test(f)){console.log('BLOCKED private file:',f);fail++;continue}const text=git(['show',':'+f]);if(/(?:AIza[0-9A-Za-z_-]{35}|gsk_[0-9A-Za-z]{35,}|sk-or-v1-[a-f0-9]{40,}|cfut_[0-9A-Za-z_-]{25,}|bc_[a-f0-9]{64}|(?:ENGINE_API_KEY|DASHBOARD_PASSWORD)\s*=\s*['"]?[a-f0-9]{48,64})/.test(text)){console.log('BLOCKED possible credential in:',f);fail++}}
console.log(`${files.length} staged files checked; ${fail} warnings. This is a limited scan, not a complete history or security audit.`);if(!files.length||fail)process.exitCode=1;
