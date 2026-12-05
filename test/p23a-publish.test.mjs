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
  const w={root,commonDir:root,localDir:join(root,'local'),repoId:123456,owner:'example',repo:'design-fixture',identityFresh:true,binding:{reviewed:true,policy_commit:'a'.repeat(40),context_commit:'b'.repeat(40)}};
  const draft={...fixture,definition_sha256:'0'.repeat(64)};
  const policy=cases.find(x=>x.id==='S-project').instance;
  const context=cases.find(x=>x.id==='S-context').instance;
  const policyBytes=Buffer.from(JSON.stringify(policy));
  const contextBytes=Buffer.from(`---\n${YAML.stringify(context).trimEnd()}\n---\nbody\n`);
  const input=JSON.stringify(draft);
  let issue=null,comment=null,branch=null,archive=null,createCalls=0,commentCalls=0,loseCreate=false,hideIssue=false;
  const api={
    auth:async()=>({verified:true,id:123}),
    issues:async()=>({items:issue&&!hideIssue?[issue]:[],partial:false}),
    issue:async()=>issue,
    createIssue:async(_owner,_repo,title,body)=>{createCalls++;issue={number:1,node_id:'I_1',html_url:'https://github.com/example/design-fixture/issues/1',title,body,user:{id:123,login:'fixture'}};if(loseCreate){loseCreate=false;throw new Error('response lost');}return issue;},
    updateIssue:async(_owner,_repo,_number,body)=>(issue.body=body,issue),
    ref:async()=>branch,
    createRef:async()=>{branch='c'.repeat(40);},
    putNewFile:async(_owner,_repo,_path,_branch,bytes)=>{archive=Buffer.from(bytes);branch='d'.repeat(40);},
    fixedBlob:async(_owner,_repo,_sha,path)=>{if(path==='.gacp/project.json')return {bytes:policyBytes,mode:'100644'};if(path==='.gacp/context.md')return {bytes:contextBytes,mode:'100644'};if(!archive)throw new GacpError('EVIDENCE_UNAVAILABLE','NOT_FOUND: archive');return {bytes:archive,mode:'100644'};},
    comments:async()=>({items:comment?[comment]:[],partial:false}),
    addComment:async(_owner,_repo,_number,body)=>{commentCalls++;comment={id:10,html_url:'https://github.com/example/design-fixture/issues/1#issuecomment-10',body,user:{id:123,login:'fixture'}};return comment;}
  };
  return {root,w,input,api,stats:()=>({createCalls,commentCalls,issue,comment}),loseResponse:()=>{loseCreate=true;},hideIssue:()=>{hideIssue=true;},showIssue:()=>{hideIssue=false;}};
}

test('P2.3-A task preview is proposed, with fixed hash and no write',()=>{const f=setup();try{const p=previewTask(f.w,f.input);assert.equal(p.definition_sha256,definitionHash(p.task));assert.equal(p.remote_writes,false);assert.equal(f.stats().createCalls,0);assert.throws(()=>previewTask(f.w,JSON.stringify({...JSON.parse(f.input),related_files:['.env']})));}finally{rmSync(f.root,{recursive:true,force:true});}});

test('P2.3-A new task draft is schema-valid and machine-local',()=>{const f=setup();try{const d=createTaskDraft(f.w,{actor:'github:user:123',title:'Review sample',description:'Review a small file',acceptance:['Record actual result'],relatedFiles:['src/example.py']});const p=previewTask(f.w,readFileSync(d.path,'utf8'));assert.equal(p.definition_sha256,d.definition_sha256);assert.equal(d.remote_writes,false);assert.equal(f.stats().createCalls,0);}finally{rmSync(f.root,{recursive:true,force:true});}});

test('P2.3-A publish stages archive and event, then repeat is idempotent',async()=>{const f=setup();try{const hash=previewTask(f.w,f.input).definition_sha256;const confirmation={repoId:f.w.repoId,definitionSha256:hash};const a=await publishTask(f.w,f.input,f.api,confirmation);assert.equal(a.state,'proposed');assert.equal(a.executable,false);assert.equal(f.stats().createCalls,1);assert.equal(f.stats().commentCalls,1);const b=await publishTask(f.w,f.input,f.api,confirmation);assert.deepEqual(b,a);assert.equal(f.stats().createCalls,1);assert.equal(f.stats().commentCalls,1);assert.match(f.stats().issue.body,/gacp:task/);assert.match(f.stats().comment.body,/task.created/);}finally{rmSync(f.root,{recursive:true,force:true});}});

test('P2.3-A lost Issue response reconciles before another create',async()=>{const f=setup();try{const confirmation={repoId:f.w.repoId,definitionSha256:previewTask(f.w,f.input).definition_sha256};f.loseResponse();await assert.rejects(publishTask(f.w,f.input,f.api,confirmation));const result=await publishTask(f.w,f.input,f.api,confirmation);assert.equal(result.state,'proposed');assert.equal(f.stats().createCalls,1);}finally{rmSync(f.root,{recursive:true,force:true});}});

test('P2.3-A uncertain Issue remains manual when remote listing has not converged',async()=>{const f=setup();try{const confirmation={repoId:f.w.repoId,definitionSha256:previewTask(f.w,f.input).definition_sha256};f.loseResponse();f.hideIssue();await assert.rejects(publishTask(f.w,f.input,f.api,confirmation));await assert.rejects(publishTask(f.w,f.input,f.api,confirmation),/Manual reconciliation required/);assert.equal(f.stats().createCalls,1);f.showIssue();assert.equal((await publishTask(f.w,f.input,f.api,confirmation)).state,'proposed');assert.equal(f.stats().createCalls,1);}finally{rmSync(f.root,{recursive:true,force:true});}});

test('P2.3-A read projection verifies fixed archive and task.created, but never grants execution',async()=>{const f=setup();try{const confirmation={repoId:f.w.repoId,definitionSha256:previewTask(f.w,f.input).definition_sha256};await publishTask(f.w,f.input,f.api,confirmation);const {issue,comment}=f.stats();const p=await projectIssue(f.w,f.api,issue,[comment]);assert.equal(p.state,'proposed');assert.equal(p.evidence,'verified_task_created');assert.equal(p.executable,false);const bad=await projectIssue(f.w,f.api,issue,[{...comment,user:{id:999,login:'other'}}]);assert.equal(bad.evidence,'unverified_claim');const noise=await projectIssue(f.w,f.api,issue,[comment,{...comment,id:11,body:'<!-- gacp:event -->\ninvalid'}]);assert.equal(noise.evidence,'verified_task_created');assert.equal(noise.errors.some(x=>x.includes('COMMENT_11')),true);}finally{rmSync(f.root,{recursive:true,force:true});}});
