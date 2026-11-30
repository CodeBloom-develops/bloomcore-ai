// Execute only on a trusted app backend. Use a scoped application key, not the admin key.
const url=process.env.BLOOMCORE_BASE_URL||'http://127.0.0.1:8017';
const key=process.env.BLOOMCORE_API_KEY;if(!key)throw Error('Configure the application API key');
const r=await fetch(url.replace(/\/$/,'')+'/v1/chat/completions',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({mode:process.env.BLOOMCORE_MODE||'local',model:'bloomcore',messages:[{role:'user',content:'Explain unit tests in one sentence.'}],max_tokens:128})});
if(!r.ok)throw Error('BloomCore request failed: '+r.status);console.log((await r.json()).choices[0].message.content);
