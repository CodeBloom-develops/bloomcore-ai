// Windows CMD companion: start only existing local services, no images/models downloaded.
import {spawnSync} from 'node:child_process';
const run=(cmd,args)=>spawnSync(cmd,args,{stdio:'inherit',windowsHide:true,timeout:30000});
const check=async(url)=>{try{return (await fetch(url,{signal:AbortSignal.timeout(2000)})).ok}catch{return false}};
if(process.platform!=='win32')throw Error('Windows only. Start services using your OS service manager.');
if(!await check('http://127.0.0.1:11434/api/tags')){const p=spawnSync('where.exe',['ollama.exe'],{encoding:'utf8'});if(p.status===0){const {spawn}=await import('node:child_process');spawn(p.stdout.trim().split(/\r?\n/)[0],['serve'],{detached:true,stdio:'ignore',windowsHide:true}).unref();console.log('Ollama start requested.')}else console.log('Ollama executable not found.');}
if(!await check('http://127.0.0.1:5000/languages')){let p=run('docker',['info','--format','{{.ServerVersion}}']);if(p.status!==0){run('docker',['desktop','start']);for(let i=0;i<30;i++){await new Promise(r=>setTimeout(r,2000));if(spawnSync('docker',['info','--format','{{.ServerVersion}}'],{stdio:'ignore',timeout:3000}).status===0)break;}}
 p=run('docker',['start','codebloom-libretranslate']);if(p.status!==0)console.log('Existing LibreTranslate container not found or Docker is unavailable. No new container created.');}
for(const [name,url] of [['Ollama','http://127.0.0.1:11434/api/tags'],['LibreTranslate','http://127.0.0.1:5000/languages']]){let ok=false;for(let i=0;i<20;i++){if(await check(url)){ok=true;break}await new Promise(r=>setTimeout(r,2000))}console.log(name+': '+(ok?'READY':'NOT READY — run npm run diagnose'));if(!ok)process.exitCode=1;}
