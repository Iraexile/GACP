#!/usr/bin/env node
// Test worker. No protocol event or executor entry point.
import {openSync,writeFileSync,fsyncSync,closeSync} from 'node:fs';
const [api,owner,repo,ref,sha,executionId,journal]=process.argv.slice(2);
const token=process.env.GITHUB_TOKEN||process.env.GH_TOKEN;
const headers={Accept:'application/vnd.github+json','User-Agent':'gacp-race-test/0.1','X-GitHub-Api-Version':'2022-11-28',...(token?{Authorization:`Bearer ${token}`}:{})};
const endpoint=`${api}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/refs`;
process.send?.({kind:'ready',executionId});
process.on('message',async message=>{
 if(message?.kind!=='go')return;
 const fd=openSync(journal,'wx',0o600);try{writeFileSync(fd,JSON.stringify({phase:'intent',ref,sha,execution_id:executionId,executable:false})+'\n');fsyncSync(fd);}finally{closeSync(fd);}
 if(message.failBeforeSend){const result={executionId,status:null,request_id:null,error:'INJECTED_PRE_SEND_FAILURE',send_monotonic_ns:null};const done=openSync(journal,'a');try{writeFileSync(done,JSON.stringify({phase:'response_observed',result})+'\n');fsyncSync(done);}finally{closeSync(done);}process.send?.({kind:'result',result});return;}
 const sent=process.hrtime.bigint();let result;
 try{
  const response=await fetch(endpoint,{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({ref,sha}),signal:AbortSignal.timeout(15000)});
  const received=process.hrtime.bigint();
  result={executionId,status:response.status,request_id:response.headers.get('x-github-request-id'),response_wall:new Date().toISOString(),request_ms:Number(received-sent)/1e6,send_monotonic_ns:String(sent),response_monotonic_ns:String(received),response_lost:message.dropResponse===true};
  // The response-loss injection occurs after the real HTTP response; do not use it to infer ownership.
  if(message.dropResponse){const audit=openSync(`${journal}.observer.json`,'wx',0o600);try{writeFileSync(audit,JSON.stringify({phase:'http_receipt_observed',ref,sha,execution_id:executionId,status:response.status,request_id:response.headers.get('x-github-request-id'),response_wall:result.response_wall})+'\n');fsyncSync(audit);}finally{closeSync(audit);}result.status=null;result.request_id=null;result.error='INJECTED_RESPONSE_LOSS';}
 }catch(e){result={executionId,status:null,request_id:null,send_monotonic_ns:String(sent),error:e?.name==='TimeoutError'?'TIMEOUT':'NETWORK_UNAVAILABLE'};}
 try{const path=`${api}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/ref/${ref.slice('refs/'.length).split('/').map(encodeURIComponent).join('/')}`;const observed=await fetch(path,{headers,signal:AbortSignal.timeout(15000)});const body=observed.status===200?await observed.json():null;const exact=observed.status===200&&body?.ref===ref&&body.object?.type==='commit';result.worker_read={status:observed.status,request_id:observed.headers.get('x-github-request-id'),sha:exact?body.object.sha:null};result.worker_judgment=exact?(body.object.sha===sha?'OWNED':'OTHER'):'UNKNOWN';}catch{result.worker_read={status:null,request_id:null,sha:null};result.worker_judgment='UNKNOWN';}
 const done=openSync(journal,'a');try{writeFileSync(done,JSON.stringify({phase:'response_observed',result})+'\n');fsyncSync(done);}finally{closeSync(done);}
 process.send?.({kind:'result',result});
});
