import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readdirSync,readFileSync,renameSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {coordinateProtocolFixture,claimRef,definitionHash} from '../dist/index.js';

const cases=JSON.parse(readFileSync(new URL('../schemas/vectors/schema-cases.json',import.meta.url))).cases;
const fixture=id=>structuredClone(cases.find(x=>x.id===id).instance);
function setup(){
 const root=mkdtempSync(join(tmpdir(),'gacp-protocol-coord-'));
 const task=fixture('S-task');task.issue_node_id='I_test';task.issue_url='https://github.com/example/fixture/issues/1';task.definition_sha256=definitionHash(task);
 const approval=fixture('S-approval');approval.definition_sha256=task.definition_sha256;
 const created=fixture('S-task.created');created.definition_sha256=task.definition_sha256;
 const approved=fixture('S-task.approved');approved.definition_sha256=task.definition_sha256;approved.previous_event_id=created.id;approved.payload.approval=structuredClone(approval);
 const claim=fixture('S-claim');claim.definition_sha256=task.definition_sha256;claim.claim_ref=claimRef('I_test',claim.attempt);
 const candidate={repoId:123456,issueNodeId:'I_test',commit:'a'.repeat(40),claim};
 let remote=null,posts=0,gets=0;
 const transport={kind:'local-fixture',readExact:async()=>{gets++;return remote;},createExact:async c=>{posts++;remote={repoId:c.repoId,ref:c.claim.claim_ref,commit:c.commit,claim:structuredClone(c.claim)};return {status:201};}};
 const eventEvidence={trustedActor:()=>true,verifyAuthorizationEvent:()=>true,validApproval:()=>true,validClaim:()=>true,validResult:()=>true,validResolution:()=>true,commentId:e=>e.event_type==='task.created'?1:2};
 const input={task,archive:structuredClone(task),approval,events:[created,approved],eventEvidence,candidate,lockRoot:root,journalRoot:root,transport};
 return {root,input,transport,counts:()=>({gets,posts}),close:()=>rmSync(root,{recursive:true,force:true})};
}
test('protocol coordination replays effective Approval, binds claim and records attempts before local transport calls',async()=>{const f=setup();try{const a=await coordinateProtocolFixture(f.input);assert.equal(a.status,'SIMULATED_REF_CONFIRMED');assert.equal(a.executable,false);assert.equal(a.source,'local-fixture');assert.equal(a.request_attempts.post,1);assert.equal(a.request_attempts.get,2);const b=await coordinateProtocolFixture(f.input);assert.equal(b.request_attempts.post,1);assert.equal(f.counts().posts,1);const records=readdirSync(f.root).filter(x=>x.startsWith('requests-')).sort().map(x=>JSON.parse(readFileSync(join(f.root,x))));assert.deepEqual(records.map(x=>x.method),['GET','POST','GET','GET']);assert.equal(records.every(x=>x.executable===false&&x.task_id===f.input.task.id),true);}finally{f.close();}});
test('protocol coordination rejects stale attempt, substituted Approval, cross-project candidate and non-fixture transport',async()=>{for(const kind of ['attempt','approval','project','transport']){const f=setup();try{if(kind==='attempt')f.input.candidate.claim.attempt=2;if(kind==='approval')f.input.approval.risk='high';if(kind==='project')f.input.candidate.repoId=999;if(kind==='transport')f.input.transport.kind='github';await assert.rejects(coordinateProtocolFixture(f.input));assert.equal(f.counts().posts,0);}finally{f.close();}}});
test('failed first read is durably counted before request and recovery does not double-create',async()=>{const f=setup();try{const read=f.transport.readExact;f.transport.readExact=async()=>{throw Error('network down before response');};await assert.rejects(coordinateProtocolFixture(f.input));let records=readdirSync(f.root).filter(x=>x.startsWith('requests-'));assert.equal(records.length,1);assert.equal(JSON.parse(readFileSync(join(f.root,records[0]))).method,'GET');f.transport.readExact=read;const result=await coordinateProtocolFixture(f.input);assert.equal(result.status,'SIMULATED_REF_CONFIRMED');assert.equal(result.request_attempts.get,3);assert.equal(result.request_attempts.post,1);assert.equal(f.counts().posts,1);}finally{f.close();}});
test('uncertain create attempt is persisted and never blindly re-sent on recovery',async()=>{const f=setup();try{f.transport.createExact=async()=>{throw Error('response unavailable');};const a=await coordinateProtocolFixture(f.input);assert.equal(a.status,'RESPONSE_UNCERTAIN');assert.equal(a.request_attempts.post,1);assert.equal(a.executable,false);const b=await coordinateProtocolFixture(f.input);assert.equal(b.status,'RESPONSE_UNCERTAIN');assert.equal(b.request_attempts.post,1);assert.equal(f.counts().posts,0);}finally{f.close();}});
test('missing request-attempt Journal stage fails closed before any new transport call',async()=>{const f=setup();try{f.transport.readExact=async()=>{throw Error('offline');};await assert.rejects(coordinateProtocolFixture(f.input));const name=readdirSync(f.root).find(x=>x.startsWith('requests-'));renameSync(join(f.root,name),join(f.root,name.replace('000001.json','000002.json')));await assert.rejects(coordinateProtocolFixture(f.input),{code:'INTEGRITY_ERROR'});assert.equal(f.counts().posts,0);}finally{f.close();}});
