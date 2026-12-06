#!/usr/bin/env node
// Test-only GitHub Ref race runner. No claim/event/executor code is imported.
import {readFileSync,writeFileSync,openSync,closeSync,fsyncSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fork} from 'node:child_process';
import {resolve,join} from 'node:path';
const args=process.argv.slice(2),arg=k=>args[args.indexOf(k)+1];
const assert=(ok,msg)=>{if(!ok)throw Error(msg);};
const hex40=x=>typeof x==='string'&&/^[0-9a-f]{40}$/.test(x);
const sha256=b=>createHash('sha256').update(b).digest('hex');
const planPath=arg('--plan');assert(planPath,'--plan required');
const raw=readFileSync(planPath),plan=JSON.parse(raw.toString('utf8'));
assert(plan.format===1&&Number.isSafeInteger(plan.repo_id)&&plan.repo_id>0,'invalid repo id');
assert(/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(plan.repository),'invalid repository');
assert(/^[a-z0-9-]{8,64}$/.test(plan.run_id),'invalid run id');
assert(Array.isArray(plan.rounds)&&plan.rounds.length>0&&plan.rounds.length<=50,'invalid round count');
assert(['C01','C02','C03','C04'].includes(plan.case_id),'case_id required');
assert(plan.case_id==='C01'?plan.rounds.length===50:plan.rounds.length===1,'case round count mismatch');
assert(plan.case_id==='C03'?(plan.drop_response_round===plan.rounds[0].id):!plan.drop_response_round,'response-loss flag/case mismatch');
assert(plan.case_id==='C04'?(plan.fail_before_send_round===plan.rounds[0].id):!plan.fail_before_send_round,'pre-send flag/case mismatch');
const prefix=`refs/heads/gacp/experiments/concurrency/${plan.run_id}/`;
const seen=new Set();for(const r of plan.rounds){
 assert(/^[a-z0-9-]{1,64}$/.test(r.id)&&r.ref===prefix+r.id&&!seen.has(r.ref),'invalid or duplicate Ref');seen.add(r.ref);
 assert(Array.isArray(r.candidates)&&r.candidates.length===(plan.case_id==='C03'?1:2),'candidate count does not match case');
 const ids=new Set();for(const c of r.candidates){assert(hex40(c.commit)&&/^[0-9a-f]{64}$/.test(c.blob_sha256)&&/^[A-Za-z0-9_.\/-]+$/.test(c.blob_path)&&!c.blob_path.includes('..')&&typeof c.execution_id==='string'&&!ids.has(c.execution_id),'invalid candidate');ids.add(c.execution_id);}
 if(r.candidates.length===2)assert(r.candidates[0].commit!==r.candidates[1].commit,'candidate commits must differ');
}
const maxPost=plan.case_id==='C01'?100:plan.case_id==='C03'?1:plan.case_id==='C02'&&args.includes('--repeat-post')?1:0;
if(!args.includes('--execute')){console.log(JSON.stringify({mode:'dry-run',plan_sha256:sha256(raw),repo_id:plan.repo_id,ref_prefix:prefix,rounds:plan.rounds.length,max_post:maxPost,remote_requests:0,executable:false}));process.exit(0);}
const localTest=args.includes('--local-test');
const testApi=arg('--api');
assert(!localTest||/^http:\/\/(127\.0\.0\.1|localhost):[0-9]{2,5}$/.test(testApi??''),'local test requires loopback API');
assert(localTest||!args.includes('--api'),'custom API forbidden for remote experiment');
const authPath=arg('--authorization');assert(authPath,'separate authorization file required');
const auth=JSON.parse(readFileSync(authPath,'utf8'));
const minGet=plan.case_id==='C01'?502:plan.case_id==='C03'?(args.includes('--recover')?6:8):plan.case_id==='C04'?10:args.includes('--repeat-post')?10:9;
assert(auth.approved===true&&auth.plan_sha256===sha256(raw)&&auth.repo_id===plan.repo_id&&auth.ref_prefix===prefix&&auth.max_post>=maxPost&&auth.max_get>=minGet&&auth.actor&&auth.expires_at&&Date.parse(auth.expires_at)>Date.now(),'authorization does not bind plan, budget, identity and expiry');
assert(!args.includes('--repeat-post')||plan.case_id==='C02','repeat POST only for C02');
assert(!args.includes('--probe-existing')||plan.case_id==='C02','existing probe only for C02');
assert(!args.includes('--recover')||plan.case_id==='C03','recovery only for C03');
assert(plan.case_id!=='C02'||args.includes('--probe-existing'),'C02 requires existing probe');
const token=process.env.GITHUB_TOKEN||process.env.GH_TOKEN;assert(localTest||token,'GitHub token required');
const [owner,repo]=plan.repository.split('/'),api=localTest?testApi:'https://api.github.com';
const headers={Accept:'application/vnd.github+json','User-Agent':'gacp-race-test/0.1','X-GitHub-Api-Version':'2022-11-28',...(token?{Authorization:`Bearer ${token}`}:{})};
let getCount=0,workerGetCount=0,postCount=0;const request=async path=>{assert(++getCount+workerGetCount<=auth.max_get,'GET budget exhausted');const r=await fetch(api+path,{headers,signal:AbortSignal.timeout(15000)});const body=r.status===404?null:await r.json();if(!r.ok&&r.status!==404)throw Error(`HTTP ${r.status} ${path}`);return {status:r.status,body,request_id:r.headers.get('x-github-request-id')};};
const base=`/repos/${owner}/${repo}`;
const identity=await request(base);assert(identity.status===200&&identity.body.id===plan.repo_id,'repository ID mismatch');
const user=await request('/user');assert(user.status===200&&user.body.login===auth.actor,'authenticated actor mismatch');
const refPath=ref=>`${base}/git/ref/${ref.slice('refs/'.length).split('/').map(encodeURIComponent).join('/')}`;
const exact=async ref=>{const r=await request(refPath(ref));if(r.status===404)return null;assert(r.body.ref===ref&&r.body.object?.type==='commit'&&hex40(r.body.object.sha),'malformed exact Ref');return {sha:r.body.object.sha,request_id:r.request_id};};
const verifyCandidate=async(r,c)=>{const commit=await request(`${base}/git/commits/${c.commit}`);assert(commit.status===200&&commit.body.sha===c.commit,'candidate commit missing');
 let tree=commit.body.tree?.sha;assert(hex40(tree),'candidate tree invalid');const parts=c.blob_path.split('/');for(let i=0;i<parts.length;i++){const t=await request(`${base}/git/trees/${tree}`);assert(t.status===200,'candidate tree missing');const e=t.body.tree?.find(x=>x.path===parts[i]);assert(e,'candidate blob path missing');if(i<parts.length-1){assert(e.type==='tree','candidate ancestor not tree');tree=e.sha;}else{assert(e.type==='blob'&&e.mode==='100644','candidate blob mode invalid');const b=await request(`${base}/git/blobs/${e.sha}`);assert(b.status===200&&b.body.sha===e.sha&&b.body.encoding==='base64','candidate blob unavailable');const bytes=Buffer.from(b.body.content.replace(/\s/g,''),'base64');assert(sha256(bytes)===c.blob_sha256,'candidate raw blob differs');const payload=JSON.parse(bytes.toString('utf8'));assert(payload.run_id===plan.run_id&&payload.round_id===r.id&&payload.execution_id===c.execution_id&&payload.repo_id===plan.repo_id&&payload.ref===r.ref,'candidate identity mismatch');}}};
const output=arg('--out');assert(output,'--out required');const fd=openSync(resolve(output),'wx',0o600);const record=x=>{writeFileSync(fd,JSON.stringify(x)+'\n');fsyncSync(fd);};
const localState=arg('--local-state');assert(localState,'--local-state required');
try{for(const r of plan.rounds){
 if(args.includes('--recover')){
  const journals=r.candidates.map((c,i)=>{const file=join(resolve(localState),plan.run_id,r.id,String(i),'intent.jsonl');const lines=readFileSync(file,'utf8').trim().split('\n').map(JSON.parse);assert(lines[0]?.phase==='intent'&&lines[0].sha===c.commit&&lines[0].ref===r.ref&&lines[0].execution_id===c.execution_id,'journal identity mismatch');return {execution_id:c.execution_id,phases:lines.map(x=>x.phase)};});
  for(const c of r.candidates)await verifyCandidate(r,c);
  const final=await exact(r.ref),winner=r.candidates.find(c=>c.commit===final?.sha);
  record({round_id:r.id,ref:r.ref,recovery:true,final_ref:final,final_execution_id:winner?.execution_id??null,journals,executable:false,post_budget_used:0,get_budget_used:getCount});
  assert(winner,'Remote evidence unavailable or does not match candidate; stop');
  continue;
 }
 if(args.includes('--probe-existing')){
  for(const c of r.candidates)await verifyCandidate(r,c);
  const existing=await exact(r.ref),winner=r.candidates.find(c=>c.commit===existing?.sha);
  assert(winner,'Existing Ref absent or does not match a pinned candidate; stop');
  let repeated=null,after=existing;
  if(args.includes('--repeat-post')){assert(++postCount<=auth.max_post,'POST budget exhausted');const response=await fetch(`${api}${base}/git/refs`,{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({ref:r.ref,sha:winner.commit}),signal:AbortSignal.timeout(15000)});repeated={status:response.status,request_id:response.headers.get('x-github-request-id')};after=await exact(r.ref);assert(after?.sha===existing.sha&&response.status!==201,'existing Ref changed or duplicate create succeeded');}
  record({round_id:r.id,ref:r.ref,probe_existing:true,original_ref:existing,final_ref:after,repeat_post:repeated,original_execution_id:winner.execution_id,second_active_execution:false,post_budget_used:postCount,executable:false});
  continue;
 }
 assert(await exact(r.ref)===null,'Ref already exists; stop');
 for(const c of r.candidates)await verifyCandidate(r,c);
 const children=r.candidates.map((c,i)=>{const dir=join(resolve(localState),plan.run_id,r.id,String(i));mkdirSync(dir,{recursive:true});return fork(new URL('./race-worker.mjs',import.meta.url),[api,owner,repo,r.ref,c.commit,c.execution_id,join(dir,'intent.jsonl')],{stdio:['ignore','ignore','ignore','ipc']});});
 const getMessage=(child,kind)=>new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error(`${kind} barrier timeout`)),20000);child.on('message',m=>{if(m.kind===kind){clearTimeout(timer);resolve(m);}});child.once('exit',code=>{clearTimeout(timer);reject(Error(`worker exited ${code}`));});});
 try{await Promise.all(children.map(c=>getMessage(c,'ready')));const results=children.map(c=>getMessage(c,'result'));const plannedPosts=plan.fail_before_send_round===r.id?0:r.candidates.length;assert(postCount+plannedPosts<=auth.max_post,'POST budget exhausted');postCount+=plannedPosts;workerGetCount+=plannedPosts;assert(getCount+workerGetCount<=auth.max_get,'GET budget exhausted');const released=process.hrtime.bigint();children.forEach((c,i)=>c.send({kind:'go',dropResponse:plan.drop_response_round===r.id&&i===0,failBeforeSend:plan.fail_before_send_round===r.id}));const replies=await Promise.all(results);const final=await exact(r.ref);const winner=r.candidates.find(c=>c.commit===final?.sha);const judgments=replies.map(x=>({execution_id:x.result.executionId,status:x.result.status,request_id:x.result.request_id,request_ms:x.result.request_ms,send_monotonic_ns:x.result.send_monotonic_ns,response_monotonic_ns:x.result.response_monotonic_ns,error:x.result.error??null,worker_read:x.result.worker_read??null,worker_judgment:x.result.worker_judgment??'UNKNOWN',parent_owns_ref:x.result.executionId===winner?.execution_id}));record({round_id:r.id,ref:r.ref,candidates:r.candidates,barrier_monotonic_ns:String(released),responses:judgments,final_ref:final,final_execution_id:winner?.execution_id??null,executable:false,post_budget_used:postCount,get_budget_used:getCount+workerGetCount});if(plan.case_id==='C04'&&plannedPosts===0){assert(!final&&replies.every(x=>x.result.error==='INJECTED_PRE_SEND_FAILURE'),'Pre-send failure evidence mismatch');continue;}assert(winner,'No matching candidate owns final Ref; stop');
 }finally{children.forEach(c=>c.kill());}
 }}finally{closeSync(fd);}
