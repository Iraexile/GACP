import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import * as core from '../dist/index.js';
const { replayTask, definitionHash, objectSha256, verifyDefinitionArchive, verifyArtifactRef, verifyPolicyContextLinks, executionGate }=core;

const cases=JSON.parse(readFileSync(new URL('../schemas/vectors/schema-cases.json',import.meta.url),'utf8')).cases;
const fixture=id=>structuredClone(cases.find(c=>c.id===id).instance);
const uid=n=>`urn:uuid:${String(n).padStart(8,'0')}-0000-4000-8000-000000000000`;
const evidence={trustedActor:()=>true,verifyAuthorizationEvent:()=>true,validApproval:()=>true,validClaim:()=>true,validResult:()=>true,validResolution:()=>true,commentId:e=>Number(e.id.slice(9,17))};
const sha=b=>createHash('sha256').update(b).digest('hex');
test('R1: same-task wrong definition hash is reported before replay filtering',()=>{
 const root=fixture('S-task.created'),approved=fixture('S-task.approved');approved.previous_event_id=root.id;approved.definition_sha256='a'.repeat(64);
 const r=replayTask([root,approved],evidence);
 assert.equal(r.state,'proposed');assert.equal(r.errors.some(e=>e.id===approved.id&&e.code==='INTEGRITY_ERROR'),true);
 const rejected=replayTask([root,approved],{...evidence,trustedActor:e=>e.id!==approved.id});
 assert.equal(rejected.errors.some(e=>e.id===approved.id&&e.code==='INTEGRITY_ERROR'),false);
 assert.equal(rejected.audit.some(e=>e.id===approved.id),true);
});
test('R2: fixed archive URL owner/repo resolves to the trusted repository ID',()=>{
 const task=fixture('S-task');task.issue_node_id='I_fixture';task.issue_url='https://github.com/example/design-fixture/issues/1';task.definition_sha256=definitionHash(task);
 const root=fixture('S-task.created');root.definition_sha256=task.definition_sha256;
 const commit='a'.repeat(40),path=`.gacp/definitions/${task.id.slice(9)}/${task.definition_sha256}.json`;
 root.links=[{relation:'gacp.definition',project_id:task.project_id,target:`https://github.com/attacker/other/blob/${commit}/${path}`}];
 const body=Buffer.from(JSON.stringify(task));
 const resolve=(owner,repo)=>owner==='example'&&repo==='design-fixture'?task.project_id:'github:999';
 assert.throws(()=>verifyDefinitionArchive(task,root,body,resolve));
 root.links[0].target=`https://github.com/example/design-fixture/blob/${commit}/${path}`;
 assert.equal(verifyDefinitionArchive(task,root,body,resolve).id,task.id);
});
test('R3: every artifact validation call rejects wrong project, path, mode and raw bytes',()=>{
 const bytes=Buffer.from('line\r\n'),ref={project_id:'github:1',path:'results/a.md',sha256:sha(bytes)};
 assert.doesNotThrow(()=>verifyArtifactRef(ref,bytes,0o100644,'github:1','results/a.md'));
 for(const changed of [{ref:{...ref,project_id:'github:2'},bytes,mode:0o100644,project:'github:1',path:'results/a.md'},
  {ref,bytes,mode:0o100644,project:'github:1',path:'results/b.md'},
  {ref,bytes,mode:0o120000,project:'github:1',path:'results/a.md'},
  {ref,bytes:Buffer.from('line\n'),mode:0o100644,project:'github:1',path:'results/a.md'}])
   assert.throws(()=>verifyArtifactRef(changed.ref,changed.bytes,changed.mode,changed.project,changed.path));
 assert.equal(core.verifyRawArtifact,undefined,'unscoped legacy artifact entry must not exist');
 assert.throws(()=>verifyArtifactRef(ref,bytes,0o100644,'github:1'));
 const lfs=Buffer.from('version https://git-lfs.github.com/spec/v1\noid sha256:'+'a'.repeat(64)+'\nsize 123\n');
 assert.throws(()=>verifyArtifactRef({...ref,sha256:sha(lfs)},lfs,0o100644,'github:1','results/a.md'));
});
test('R4: independent cancellation and verification reject missing fixed-source / actual-author proof',()=>{
 const root=fixture('S-task.created'),cancel=fixture('S-task.cancelled');cancel.previous_event_id=root.id;cancel.revision=1;cancel.attempt=0;cancel.from_state='proposed';cancel.to_state='cancelled';
 const r=replayTask([root,cancel],{...evidence,verifyAuthorizationEvent:event=>event.event_type!=='task.cancelled'});
 assert.equal(r.state,'proposed');assert.equal(r.errors.length,0);assert.equal(r.audit.some(e=>e.id===cancel.id&&e.code==='APPROVAL_INVALID'),true);
 const verify=fixture('S-verification.passed');
 const policy=fixture('S-project'),context=fixture('S-context'),commit=context.policy_ref;
 const resolver=(owner,repo)=>owner==='example'&&repo==='design-fixture'?verify.project_id:'github:999';
 const links=[{relation:'gacp.policy',project_id:verify.project_id,target:`https://github.com/example/design-fixture/blob/${commit}/.gacp/project.json`},{relation:'gacp.context',project_id:verify.project_id,target:`https://github.com/example/design-fixture/blob/${commit}/.gacp/context.md`}];
 verify.links=links;
 assert.throws(()=>verifyPolicyContextLinks(verify,undefined,context,policy,commit,commit,'github:user:999',resolver));
 assert.doesNotThrow(()=>verifyPolicyContextLinks(verify,undefined,context,policy,commit,commit,verify.actor,resolver));
 cancel.links=links;
 assert.doesNotThrow(()=>verifyPolicyContextLinks(cancel,undefined,context,policy,commit,commit,cancel.actor,resolver));
 assert.throws(()=>verifyPolicyContextLinks({...cancel,payload:{...cancel.payload,revoked_by:'github:user:999'}},undefined,context,policy,commit,commit,cancel.actor,resolver));
 assert.throws(()=>verifyPolicyContextLinks({...verify,links:[links[0]]},undefined,context,policy,commit,commit,verify.actor,resolver));
 assert.throws(()=>verifyPolicyContextLinks({...verify,links:[links[0],{...links[1],target:links[1].target.replace('example/design-fixture','attacker/other')}]},undefined,context,policy,commit,commit,verify.actor,resolver));
 const approved=fixture('S-task.approved');approved.links=links;approved.payload.approval.links=links;
 assert.doesNotThrow(()=>verifyPolicyContextLinks(approved,approved.payload.approval,context,policy,commit,commit,approved.actor,resolver));
 assert.throws(()=>verifyPolicyContextLinks(approved,{...approved.payload.approval,links:[links[0]]},context,policy,commit,commit,approved.actor,resolver));
});
test('R5: current policy/context gate compares raw blob bytes, not only commit labels',()=>{
 const task=fixture('S-task');task.issue_node_id='I_fixture';task.issue_url='https://github.com/example/design-fixture/issues/1';task.definition_sha256=definitionHash(task);
 const approval=fixture('S-approval');approval.definition_sha256=task.definition_sha256;
 const policy=fixture('S-project'),context=fixture('S-context'),commit='a'.repeat(40);
 const pb=Buffer.from(JSON.stringify(policy)),cb=Buffer.from('---\n'+Object.entries(context).map(([k,v])=>k+': '+JSON.stringify(v)).join('\n')+'\n---\nBackground.\n');
 const x={task,archive:structuredClone(task),issue:{id:task.issue_node_id,url:task.issue_url,title:task.title},approval,policy,context,policyCommit:commit,contextCommit:commit,trustedPolicyCommit:commit,currentPolicyCommit:commit,currentContextCommit:commit,currentPolicyTrusted:true,currentContextTrusted:true,authorizationReceiptVerified:true,policyBlob:pb,contextBlob:cb,currentPolicyBlob:Buffer.from(pb),currentContextBlob:Buffer.from(cb)};
 const replay={project_id:task.project_id,task_id:task.id,definition_sha256:task.definition_sha256,approval_id:approval.id,approval_sha256:objectSha256(approval),audit:[],state:'ready',attempt:1,revision:1,head:'x',selected:[],discarded:[],errors:[]};
 const local={receipt_id:'local:test',task_id:task.id,project_id:task.project_id,definition_sha256:task.definition_sha256,attempt:1,scope:approval.scope,risk:approval.risk,expires_at:approval.expires_at,actor:approval.approved_by};const run=y=>executionGate(y,replay,'2026-11-24T12:00:00Z',{operation:'edit',paths:['src/a.ts']},'supervised',local,()=>true).allowed;
 assert.equal(run(x),true);assert.equal(run({...x,currentPolicyBlob:Buffer.from(JSON.stringify({...policy,default_branch:'other'}))}),false);
 assert.equal(run({...x,currentContextBlob:Buffer.from(cb.toString().replace('Background.','Changed.'))}),false);
 assert.equal(run({...x,policyBlob:Buffer.from('{}'),currentPolicyBlob:Buffer.from('{}')}),false,'parsed policy must be bound to the pinned raw blob');
 assert.equal(run({...x,currentPolicyCommit:'b'.repeat(40)}),true,'same raw blob content at a new reviewed commit stays valid');
 assert.equal(run({...x,currentPolicyCommit:'b'.repeat(40),currentPolicyTrusted:false}),false);
});
