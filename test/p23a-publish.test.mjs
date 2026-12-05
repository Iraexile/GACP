import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {readFileSync} from 'node:fs';
import YAML from 'yaml';
import {createTaskDraft,previewTask,publishTask,projectIssue,definitionHash,GacpError} from '../dist/index.js';

const cases=JSON.parse(readFileSync(new URL('../schemas/vectors/schema-cases.json',import.meta.url),'utf8')).cases;
const fixture=cases.find(x=>x.id==='S-task').instance;
function setup(){
  const root=mkdtempSync(join(tmpdir(),'gacp-publish-'));
  const w={root,commonDir:root,localDir:join(root,'local'),worktreeKey:'one',remoteUrl:'https://github.com/example/design-fixture.git',repoId:123456,owner:'example',repo:'design-fixture',identityFresh:true,binding:{reviewed:true,policy_commit:'a'.repeat(40),context_commit:'b'.repeat(40)}};
  const draft={...fixture,definition_sha256:'0'.repeat(64)};
  const policy=cases.find(x=>x.id==='S-project').instance;
  const context=cases.find(x=>x.id==='S-context').instance;
  const policyBytes=Buffer.from(JSON.stringify(policy));
  const contextBytes=Buffer.from(`---\n${YAML.stringify(context).trimEnd()}\n---\nbody\n`);
  const input=JSON.stringify(draft);
  let issue=null,comment=null,branch=null,archive=null,createCalls=0,commentCalls=0,loseCreate=false,hideIssue=false,loseAt=null;
  const api={
    auth:async()=>({verified:true,id:123}),
    issues:async()=>({items:issue&&!hideIssue?[issue]:[],partial:false}),
    issue:async()=>issue,
    createIssue:async(_owner,_repo,title,body)=>{createCalls++;issue={number:1,node_id:'I_1',html_url:'https://github.com/example/design-fixture/issues/1',title,body,created_at:'2026-11-24T00:00:00Z',updated_at:'2026-11-24T00:00:00Z',user:{id:123,login:'fixture'}};if(loseCreate){loseCreate=false;throw new Error('response lost');}return issue;},
    updateIssue:async(_owner,_repo,_number,body)=>{issue.body=body;if(loseAt==='body'){loseAt=null;throw new Error('response lost');}return issue;},
    ref:async()=>branch,
    commitParents:async()=>['b'.repeat(40)],
    createRef:async(_owner,_repo,_ref,sha)=>{branch=sha;if(loseAt==='ref'){loseAt=null;throw new Error('response lost');}},
    putNewFile:async(_owner,_repo,_path,_branch,bytes)=>{archive=Buffer.from(bytes);branch='d'.repeat(40);if(loseAt==='archive'){loseAt=null;throw new Error('response lost');}},
    fixedBlob:async(_owner,_repo,_sha,path)=>{if(path==='.gacp/project.json')return {bytes:policyBytes,mode:'100644'};if(path==='.gacp/context.md')return {bytes:contextBytes,mode:'100644'};if(!archive)throw new GacpError('EVIDENCE_UNAVAILABLE','NOT_FOUND: archive');return {bytes:archive,mode:'100644'};},
    comments:async()=>({items:comment?[comment]:[],partial:false}),
    addComment:async(_owner,_repo,_number,body)=>{commentCalls++;comment={id:10,html_url:'https://github.com/example/design-fixture/issues/1#issuecomment-10',body,created_at:'2026-11-24T00:01:00Z',updated_at:'2026-11-24T00:01:00Z',user:{id:123,login:'fixture'}};if(loseAt==='comment'){loseAt=null;throw new Error('response lost');}return comment;}
  };
  return {root,w,input,api,stats:()=>({createCalls,commentCalls,issue,comment}),deleteComment:()=>{comment=null;},deleteIssue:()=>{issue=null;},loseResponse:()=>{loseCreate=true;},loseStage:x=>{loseAt=x;},hideIssue:()=>{hideIssue=true;},showIssue:()=>{hideIssue=false;}};
}

test('P2.3-A task preview is proposed, with fixed hash and no write',()=>{const f=setup();try{const p=previewTask(f.w,f.input);assert.equal(p.definition_sha256,definitionHash(p.task));assert.equal(p.remote_writes,false);assert.equal(f.stats().createCalls,0);assert.throws(()=>previewTask(f.w,JSON.stringify({...JSON.parse(f.input),related_files:['.env']})));}finally{rmSync(f.root,{recursive:true,force:true});}});

test('P2.3-A new task draft is schema-valid and machine-local',()=>{const f=setup();try{const d=createTaskDraft(f.w,{actor:'github:user:123',title:'Review sample',description:'Review a small file',acceptance:['Record actual result'],relatedFiles:['src/example.py']});const p=previewTask(f.w,readFileSync(d.path,'utf8'));assert.equal(p.definition_sha256,d.definition_sha256);assert.equal(d.remote_writes,false);assert.equal(f.stats().createCalls,0);}finally{rmSync(f.root,{recursive:true,force:true});}});

test('P2.3-A publish stages archive and event, then repeat is idempotent',async()=>{const f=setup();try{const hash=previewTask(f.w,f.input).definition_sha256;const confirmation={repoId:f.w.repoId,definitionSha256:hash};const a=await publishTask(f.w,f.input,f.api,confirmation);assert.equal(a.state,'proposed');assert.equal(a.executable,false);assert.equal(f.stats().createCalls,1);assert.equal(f.stats().commentCalls,1);const b=await publishTask(f.w,f.input,f.api,confirmation);assert.deepEqual(b,a);assert.equal(f.stats().createCalls,1);assert.equal(f.stats().commentCalls,1);assert.match(f.stats().issue.body,/gacp:task/);assert.match(f.stats().comment.body,/task.created/);}finally{rmSync(f.root,{recursive:true,force:true});}});

test('P2.3-A lost Issue response reconciles before another create',async()=>{const f=setup();try{const confirmation={repoId:f.w.repoId,definitionSha256:previewTask(f.w,f.input).definition_sha256};f.loseResponse();await assert.rejects(publishTask(f.w,f.input,f.api,confirmation));const result=await publishTask(f.w,f.input,f.api,confirmation);assert.equal(result.state,'proposed');assert.equal(f.stats().createCalls,1);}finally{rmSync(f.root,{recursive:true,force:true});}});

test('P2.3-A uncertain Issue remains manual when remote listing has not converged',async()=>{const f=setup();try{const confirmation={repoId:f.w.repoId,definitionSha256:previewTask(f.w,f.input).definition_sha256};f.loseResponse();f.hideIssue();await assert.rejects(publishTask(f.w,f.input,f.api,confirmation));await assert.rejects(publishTask(f.w,f.input,f.api,confirmation),/Manual reconciliation required/);assert.equal(f.stats().createCalls,1);f.showIssue();assert.equal((await publishTask(f.w,f.input,f.api,confirmation)).state,'proposed');assert.equal(f.stats().createCalls,1);}finally{rmSync(f.root,{recursive:true,force:true});}});

test('P2.3-A read projection verifies fixed archive and task.created, but never grants execution',async()=>{const f=setup();try{const confirmation={repoId:f.w.repoId,definitionSha256:previewTask(f.w,f.input).definition_sha256};await publishTask(f.w,f.input,f.api,confirmation);const {issue,comment}=f.stats();const p=await projectIssue(f.w,f.api,issue,[comment]);assert.equal(p.state,'proposed');assert.equal(p.evidence,'verified_task_created');assert.equal(p.executable,false);const bad=await projectIssue(f.w,f.api,issue,[{...comment,user:{id:999,login:'other'}}]);assert.equal(bad.evidence,'unverified_claim');const noise=await projectIssue(f.w,f.api,issue,[comment,{...comment,id:11,body:'<!-- gacp:event -->\ninvalid'}]);assert.equal(noise.evidence,'verified_task_created');assert.equal(noise.errors.some(x=>x.includes('COMMENT_11')),true);}finally{rmSync(f.root,{recursive:true,force:true});}});

test('I1 completed publication rechecks remote Issue, archive and event',async()=>{for(const damage of ['issue','comment','archive']){const f=setup();try{const c={repoId:f.w.repoId,definitionSha256:previewTask(f.w,f.input).definition_sha256};await publishTask(f.w,f.input,f.api,c);if(damage==='issue')f.stats().issue.body='tampered';if(damage==='comment')f.deleteComment();if(damage==='archive')f.api.fixedBlob=async()=>{throw new GacpError('EVIDENCE_UNAVAILABLE','NOT_FOUND: archive')};await assert.rejects(publishTask(f.w,f.input,f.api,c),undefined,damage);assert.equal(f.stats().createCalls,1);assert.equal(f.stats().commentCalls,1);}finally{rmSync(f.root,{recursive:true,force:true});}}});

test('I2 a second worktree finds the same publication identity and remote objects',async()=>{const f=setup();try{const c={repoId:f.w.repoId,definitionSha256:previewTask(f.w,f.input).definition_sha256};const first=await publishTask(f.w,f.input,f.api,c);const other={...f.w,localDir:join(f.root,'second'),worktreeKey:'two'};const second=await publishTask(other,f.input,f.api,c);assert.equal(second.operation_id,first.operation_id);assert.equal(second.issue_url,first.issue_url);assert.equal(f.stats().createCalls,1);assert.equal(f.stats().commentCalls,1);}finally{rmSync(f.root,{recursive:true,force:true});}});
test('J2 a task ID collision without the publication marker blocks a second Issue',async()=>{const f=setup();try{const draft=JSON.parse(f.input);f.api.issues=async()=>({items:[{number:2,node_id:'I_2',html_url:'https://github.com/example/design-fixture/issues/2',title:'other',body:`<!-- gacp:task -->\n\n\`\`\`json\n${JSON.stringify({...draft,operation_id:'urn:uuid:aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'})}\n\`\`\``,user:{id:123,login:'fixture'}}],partial:false});const c={repoId:f.w.repoId,definitionSha256:previewTask(f.w,f.input).definition_sha256};await assert.rejects(publishTask(f.w,f.input,f.api,c),/collision|conflict|identity/i);assert.equal(f.stats().createCalls,0);}finally{rmSync(f.root,{recursive:true,force:true});}});
test('J2 a preexisting definition ref without an Issue stops instead of creating an Issue',async()=>{const f=setup();try{f.api.ref=async()=>f.w.binding.context_commit;const c={repoId:f.w.repoId,definitionSha256:previewTask(f.w,f.input).definition_sha256};await assert.rejects(publishTask(f.w,f.input,f.api,c),/ref|archive|manual/i);assert.equal(f.stats().createCalls,0);}finally{rmSync(f.root,{recursive:true,force:true});}});

test('I3 a resumed publication refuses changed reviewed Context anchor',async()=>{const f=setup();try{const c={repoId:f.w.repoId,definitionSha256:previewTask(f.w,f.input).definition_sha256};f.loseResponse();await assert.rejects(publishTask(f.w,f.input,f.api,c));f.w.binding.context_commit='e'.repeat(40);await assert.rejects(publishTask(f.w,f.input,f.api,c),/anchor|Context|context/i);}finally{rmSync(f.root,{recursive:true,force:true});}});

test('I4 a historically reviewed Context remains valid after current Context advances',async()=>{const f=setup();try{const c={repoId:f.w.repoId,definitionSha256:previewTask(f.w,f.input).definition_sha256};await publishTask(f.w,f.input,f.api,c);const old=f.w.binding.context_commit;f.w.binding.trusted_anchor_history=[{policy_commit:f.w.binding.policy_commit,context_commit:old,reviewed_at:'2026-11-24T00:00:00Z'}];f.w.binding.context_commit='e'.repeat(40);const p=await projectIssue(f.w,f.api,f.stats().issue,[f.stats().comment]);assert.equal(p.evidence,'verified_task_created');assert.equal(p.trust_source,'historical_anchor');}finally{rmSync(f.root,{recursive:true,force:true});}});

test('I1 each later remote side effect can be recovered after response loss',async()=>{for(const stage of ['body','ref','archive','comment']){const f=setup();try{const c={repoId:f.w.repoId,definitionSha256:previewTask(f.w,f.input).definition_sha256};f.loseStage(stage);await assert.rejects(publishTask(f.w,f.input,f.api,c),undefined,stage);const r=await publishTask(f.w,f.input,f.api,c);assert.equal(r.state,'proposed',stage);assert.equal(f.stats().createCalls,1,stage);assert.equal(f.stats().commentCalls,1,stage);}finally{rmSync(f.root,{recursive:true,force:true});}}});

test('I3 an unrelated archive branch origin is rejected even when content matches',async()=>{const f=setup();try{const c={repoId:f.w.repoId,definitionSha256:previewTask(f.w,f.input).definition_sha256};await publishTask(f.w,f.input,f.api,c);f.api.commitParents=async()=>['f'.repeat(40)];await assert.rejects(publishTask(f.w,f.input,f.api,c),/descend directly/);}finally{rmSync(f.root,{recursive:true,force:true});}});

test('I4 missing persistent archive ref downgrades historical projection',async()=>{const f=setup();try{const c={repoId:f.w.repoId,definitionSha256:previewTask(f.w,f.input).definition_sha256};await publishTask(f.w,f.input,f.api,c);f.api.ref=async()=>null;const p=await projectIssue(f.w,f.api,f.stats().issue,[f.stats().comment]);assert.equal(p.evidence,'unverified_claim');assert.match(p.errors.join(','),/retained/);await assert.rejects(publishTask(f.w,f.input,f.api,c));}finally{rmSync(f.root,{recursive:true,force:true});}});

test('I2 concurrent publishers detect duplicate remote Issues and do not claim exactly once',async()=>{const f=setup();try{const c={repoId:f.w.repoId,definitionSha256:previewTask(f.w,f.input).definition_sha256},all=[];f.api.issues=async()=>({items:[...all],partial:false});f.api.createIssue=async(_o,_r,title,body)=>{const number=all.length+1;all.push({number,node_id:`I_${number}`,html_url:`https://github.com/example/design-fixture/issues/${number}`,title,body,created_at:'2026-11-24T00:00:00Z',updated_at:'2026-11-24T00:00:00Z',user:{id:123,login:'fixture'}});};const other={...f.w,localDir:join(f.root,'other'),worktreeKey:'two'};const results=await Promise.allSettled([publishTask(f.w,f.input,f.api,c),publishTask(other,f.input,f.api,c)]);assert.equal(results.every(x=>x.status==='fulfilled'),false);assert.equal(all.length,2);assert.equal(results.some(x=>x.status==='rejected'&&x.reason.code==='CONFLICT'),true);}finally{rmSync(f.root,{recursive:true,force:true});}});
