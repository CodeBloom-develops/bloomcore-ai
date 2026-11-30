// BloomCore AI v0.4.1 live verification. Run from the project directory.
import {spawnSync} from 'node:child_process';
import {existsSync,readFileSync,mkdtempSync,rmSync,mkdirSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {parseEnv} from 'node:util';
const args=process.argv.slice(2);const phase=args[0]||'local';
if(!['local','cloud','optional','copy-key'].includes(phase)){console.error('Use local, cloud, optional, or copy-key');process.exit(1)}
const env=parseEnv(readFileSync('.env','utf8'));const key=env.ENGINE_API_KEY;
if(!key||key.length<32||!/^[\x21-\x7e]+$/.test(key)){console.error('Invalid or missing ENGINE_API_KEY in .env');process.exit(1)}
if(phase==='copy-key'){
 const p=spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-Command','Set-Clipboard -Value ([Console]::In.ReadToEnd())'],{input:key,encoding:'utf8',windowsHide:true});
 if(p.status!==0){console.error('Clipboard operation failed. Use Notepad to copy the key privately.');process.exit(1)}
 console.log('Engine key copied privately. Paste in BloomCore.');process.exit(0);
}
if(phase!=='local'&&(!args.includes('--confirm-free')||env.CLOUD_FREE_CONFIRMED!=='true')){console.error('Confirm provider accounts remain free, set CLOUD_FREE_CONFIRMED=true, and supply --confirm-free.');process.exit(1)}
const root=(process.env.BLOOM_VERIFY_URL||'http://127.0.0.1:'+(env.PORT||8017)).trim().replace(/\/$/,'');const origin=new URL(root);if(origin.username||origin.password||origin.pathname!=='/'||origin.search||origin.hash||!(origin.protocol==='https:'||origin.protocol==='http:'&&origin.hostname==='127.0.0.1'))throw Error('Use an HTTPS or loopback origin only');const results=[];let last=0;const buckets=new Map();let registry=[];let temp;let generatedAudio;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function call(path,{body,route='',auth=true,raw,timeout=600000}={}){
 const group=route.startsWith('groq-')?(route.includes('whisper')?'groq-audio':route==='groq-tts'?'groq-tts':'groq-chat'):route.startsWith('cf-')?'cf':route;
 const gap=group==='openrouter'?31000:group==='groq-chat'||group==='gemini'||group==='cf'?21000:group==='groq-audio'?31000:group==='groq-tts'?61000:0;
 const delay=Math.max(0,last+6500-Date.now(),(buckets.get(group)||0)+gap-Date.now());if(delay>0)await sleep(delay);
 last=Date.now();if(group)buckets.set(group,last);
 const headers=auth?{Authorization:'Bearer '+key}:{};if(body)headers['Content-Type']='application/json';if(raw)headers['Content-Type']='audio/wav';
 return fetch(new URL(path,root),{headers,method:body||raw?'POST':'GET',body:raw|| (body?JSON.stringify(body):undefined),signal:AbortSignal.timeout(timeout),redirect:'error'});
}
function requireOk(condition,message){if(!condition)throw Error(message)}
async function json(r){const d=await r.json();requireOk(r.ok,`HTTP ${r.status}: ${d.error?.message||'request failed'}`);return d;}
async function test(name,fn){process.stdout.write(name+' ... ');const start=Date.now();try{const detail=await fn();const row={test:name,status:'PASS',ms:Date.now()-start,detail:detail||''};results.push(row);console.log('PASS',row.detail)}catch(e){const message=String(e.message||e).replaceAll(key,'[REDACTED]');results.push({test:name,status:'FAIL',ms:Date.now()-start,detail:message});console.log('FAIL',message)}}
function skip(name,reason){results.push({test:name,status:'SKIP',ms:0,detail:reason});console.log(name+' ... SKIP '+reason)}
const prompt=[{role:'user',content:'Reply with only the word OK.'}];
async function chat(mode,profile,route,stream){const r=await call('/v1/chat/completions',{route,body:{model:'bloomcore',mode,profile,route,stream,max_tokens:256,messages:prompt}});if(!r.ok)await json(r);
 if(!stream){const d=await json(r);requireOk(d.choices?.[0]?.message?.content?.trim(),'Empty answer');requireOk(!route||route===d.provider,'Unexpected provider');return `${d.provider}; ${d.latency_ms}ms; answer: ${d.choices[0].message.content.slice(0,160)}`}
 requireOk(r.headers.get('content-type')?.includes('text/event-stream'),'Missing SSE content type');const reader=r.body.getReader(),decoder=new TextDecoder();let buf='',answer='',end,first=null;const t=Date.now();let deltaCount=0;function line(s){if(!s.startsWith('data: '))return;const d=JSON.parse(s.slice(6));if(d.type==='error')throw Error(`Stream ${d.status}: ${d.message}`);if(d.type==='delta'){requireOk(!route||route===d.provider,'Unexpected provider');if(first===null)first=Date.now()-t;answer+=d.text;deltaCount++}if(d.type==='done')end=d;}
 try{while(true){const {done,value}=await reader.read();buf+=done?decoder.decode():decoder.decode(value,{stream:true});const lines=buf.split('\n');buf=lines.pop();for(const s of lines)line(s);if(done){line(buf);break}}}finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
 requireOk(end&&answer.trim(),'Incomplete stream');requireOk(!route||route===end.provider,'Unexpected final provider');return `${end.provider}; ${end.latency_ms}ms; first delta after headers ${first}ms; ${deltaCount} deltas; answer: ${answer.slice(0,160)}`;
}
async function translate(mode,route,source,target,text){const d=await json(await call('/v1/translate',{route,body:{mode,route,profile:'fast',source,target,text,max_tokens:256}}));requireOk(d.translation?.trim(),'Empty translation');requireOk(!route||d.provider===route,'Unexpected provider');return `${d.provider}; ${d.translation}`;}
function audio(){const flag=args.indexOf('--audio');if(flag>=0){const f=args[flag+1];if(!f||!existsSync(f))throw Error('Audio file not found');return readFileSync(f)}if(generatedAudio)return generatedAudio;if(process.platform!=='win32')throw Error('Supply --audio path-to-wav');temp=mkdtempSync(join(tmpdir(),'bloomcore-verify-'));const file=join(temp,'sample.wav');const p=spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',"Add-Type -AssemblyName System.Speech; $s=New-Object System.Speech.Synthesis.SpeechSynthesizer; $s.SetOutputToWaveFile($env:BLOOM_TEST_WAV); $s.Speak('Hello, this is a test of BloomCore AI.'); $s.Dispose()"],{env:{...process.env,BLOOM_TEST_WAV:file},windowsHide:true,timeout:30000});requireOk(p.status===0&&existsSync(file),'Windows speech sample unavailable; use --audio path-to-wav');return generatedAudio=readFileSync(file)}
async function transcribe(mode,route){const bytes=audio();requireOk(bytes.length<=5*1024*1024&&bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WAVE','Use WAV under 5 MB');const d=await json(await call(`/v1/audio/transcriptions?mode=${mode}&route=${route}&profile=fast`,{route,raw:bytes,timeout:610000}));requireOk(d.provider===route&&d.text?.trim(),'No transcript or unexpected provider');return `${d.model}; transcript: ${d.text}`;}
try{
 await test('Engine health',async()=>{const d=await json(await call('/health',{auth:false}));requireOk(d.status==='ok'&&d.version==='0.4.1'&&['node','worker'].includes(d.runtime),'Unexpected engine version or runtime');return d.version});
 if(results.at(-1).status!=='PASS')throw Error('Engine not ready; check port 8017.');
 await test('Reject unauthenticated API',async()=>{const r=await call('/v1/models',{auth:false});requireOk(r.status===401,`Expected 401, got ${r.status}`);return '401'});
 await test('Authenticated route registry',async()=>{const d=await json(await call('/v1/models'));requireOk(Array.isArray(d.data)&&d.data.length,'No routes');registry=d.data;return `${registry.length} configured routes`});
 if(results.at(-1).status!=='PASS')throw Error('Authentication failed. Check .env and running server.');
 const has=id=>registry.some(p=>p.id===id);
 if(phase==='local'){
 for(const [profile,primary] of [['fast','ollama-1.5b'],['balanced','ollama-3b'],['advanced','ollama-7b']])await test(`Local ${profile} streaming`,async()=>{const detail=await chat('local',profile,undefined,true);requireOk(detail.startsWith(primary+';'),'Preferred route not used: '+detail);return detail});
 await test('Manual Qwen 1.5B non-streaming',()=>chat('local','fast','ollama-1.5b',false));
 await test('Reject cloud route in private mode',async()=>{const r=await call('/v1/chat/completions',{body:{mode:'local',route:'gemini',messages:prompt}});requireOk(r.status===400,`Expected 400, got ${r.status}`);return '400'});
 await test('LibreTranslate English to French',()=>translate('local','libretranslate','en','fr','Hello, how are you today?'));
 await test('LibreTranslate English to Chinese',()=>translate('local','libretranslate','en','zh','I enjoy reading novels.'));
 await test('Automatic local translation',()=>translate('local',undefined,'en','fr','Hello, how are you today?'));
 await test('Local Faster Whisper transcription',()=>transcribe('local','faster-whisper'));
 if(has('windows-tts'))await test('Local Windows TTS',async()=>{const r=await call('/v1/audio/speech',{body:{mode:'local',route:'windows-tts',text:'Hello from BloomCore.'}});if(!r.ok)await json(r);const b=Buffer.from(await r.arrayBuffer());requireOk(b.length>44&&b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WAVE','Invalid WAV');return b.length+' bytes WAV'});else skip('Local Windows TTS','Not configured');
 }else if(phase==='cloud'){
 for(const [id,stream] of [['gemini',true],['groq-qwen',true],['groq-20b',true],['groq-120b',true],['cf-llama',true],['cf-qwen',true],['openrouter',true]]){if(has(id))await test(`Cloud ${id}${stream?' streaming':''}`,()=>chat('cloud','fast',id,stream));else skip(id,'Not configured');}
 for(const [profile,primary] of [['fast','gemini'],['balanced','groq-qwen'],['advanced','groq-120b']]){if(has(primary)){await test('Cloud automatic '+profile,()=>chat('cloud',profile,undefined,true));/* automatic may consume several buckets */await sleep(61000); }else skip(profile,'Primary not configured');}
 if(has('gemini'))await test('Cloud translation English to French',()=>translate('cloud','gemini','en','fr','Hello, how are you today?'));else skip('Cloud translation','Gemini not configured');
 }else{
 if(has('cf-m2m100'))await test('Cloud dedicated translation',()=>translate('cloud','cf-m2m100','en','fr','Hello, how are you today?'));else skip('cf-m2m100','Optional route disabled');
 for(const id of ['groq-whisper','groq-whisper-turbo'])if(has(id))await test('Cloud '+id,()=>transcribe('cloud',id));else skip(id,'Optional route disabled');
 if(has('groq-tts'))await test('Cloud speech synthesis',async()=>{const r=await call('/v1/audio/speech',{route:'groq-tts',body:{mode:'cloud',route:'groq-tts',text:'Hello, this is BloomCore AI.'}});if(!r.ok)await json(r);const b=Buffer.from(await r.arrayBuffer());requireOk(b.length>44&&b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WAVE','Invalid WAV output');return `${b.length} bytes of WAV audio (listen separately to validate)`});else skip('groq-tts','Optional route disabled');
 }
 await test('Provider health and timing endpoint',async()=>{const d=await json(await call('/v1/providers/health'));requireOk(Array.isArray(d.data),'Missing health data');console.log('\n');console.table(d.data.map(p=>({id:p.id,configured:p.configured,successes:p.successes,failures:p.failures,lastStatus:p.lastStatus,lastError:p.lastError,lastLatencyMs:p.lastLatencyMs,timeout_ms:p.timeout_ms})));return 'Health registry returned'});
}catch(e){console.error('Stopped:',e.message);process.exitCode=1}finally{if(temp)rmSync(temp,{recursive:true,force:true});console.table(results);console.log('PASS:',results.filter(r=>r.status==='PASS').length,'FAIL:',results.filter(r=>r.status==='FAIL').length,'SKIP:',results.filter(r=>r.status==='SKIP').length);const reportDir=join(process.cwd(),'.runtime');mkdirSync(reportDir,{recursive:true});writeFileSync(join(reportDir,'verify-'+phase+'.json'),JSON.stringify({phase,results},null,2));console.log('Report saved in .runtime');console.log('Transport checks only: inspect answer/translation/transcript quality, provider costs, and deployment separately.');if(results.some(r=>r.status==='FAIL'))process.exitCode=1}
