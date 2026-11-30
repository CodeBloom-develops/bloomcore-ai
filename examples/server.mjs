// Run from a trusted backend only. Set BLOOM_URL and ENGINE_API_KEY in its server environment.
const url=process.env.BLOOM_URL||'http://127.0.0.1:8017';
if(!process.env.ENGINE_API_KEY)throw new Error('Configure engine key');
const r=await fetch(url+'/v1/chat/completions',{method:'POST',headers:{Authorization:'Bearer '+process.env.ENGINE_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({mode:process.env.BLOOM_MODE||'local',model:'bloomcore',messages:[{role:'user',content:'Explain unit tests in one sentence.'}],max_tokens:128})});
if(!r.ok)throw new Error('BloomCore request failed: '+r.status);console.log((await r.json()).choices[0].message.content);
