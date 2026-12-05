import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {initFullPreview,initFullApply,reviewAnchors,navigateFixed,parseJsonObject,parseContextBlob,resolveWorkspace} from '../dist/index.js';
const apply=(w,opts)=>initFullApply(w,initFullPreview(w,opts));

test('P2.3-A init creates draft policy first, then Context with fixed policy SHA; repeated apply preserves bytes',()=>{
  const root=mkdtempSync(join(tmpdir(),'gacp-init-'));
  const w={root,owner:'example',repo:'sample',repoId:123,commonDir:root,localDir:join(root,'local'),identityFresh:true};
  const base={actor:'github:user:123',defaultBranch:'trunk'};
  try{
    const first=initFullPreview(w,base);assert.equal(first.entries.filter(e=>e.action==='create').length,2);assert.equal(first.entries.at(-1).action,'pending');
    const a=apply(w,base);assert.equal(a.created.length,2);
    const projectPath=join(root,'.gacp','project.json'),projectBytes=readFileSync(projectPath,'utf8');
    const policy=parseJsonObject(projectBytes);assert.equal(policy.ok,true);assert.equal(policy.value.default_branch,'trunk');
    const commit='a'.repeat(40),second=apply(w,{...base,policyCommit:commit});assert.equal(second.created.length,1);
    const contextPath=join(root,'.gacp','context.md'),contextBytes=readFileSync(contextPath);
    assert.equal(parseContextBlob(contextBytes).policy_ref,commit);
    const repeated=apply(w,{...base,policyCommit:commit});assert.equal(repeated.created.length,0);
    assert.equal(readFileSync(projectPath,'utf8'),projectBytes);assert.deepEqual(readFileSync(contextPath),contextBytes);
    writeFileSync(join(root,'.gacp','README.md'),'user content');assert.throws(()=>apply(w,base));
    assert.equal(readFileSync(projectPath,'utf8'),projectBytes);
  }finally{rmSync(root,{recursive:true,force:true});}
});

test('P2.3-A fixed remote policy and Context must bind repository before local anchor review',async()=>{
  const root=mkdtempSync(join(tmpdir(),'gacp-anchors-'));
  const w={root,owner:'example',repo:'sample',repoId:123,commonDir:root,localDir:join(root,'local'),identityFresh:true,binding:{reviewed:false,policy_commit:null,context_commit:null}};
  const base={actor:'github:user:123',defaultBranch:'trunk'},policyCommit='a'.repeat(40),contextCommit='b'.repeat(40);
  try{
    apply(w,base);apply(w,{...base,policyCommit});
    mkdirSync(w.localDir,{recursive:true});writeFileSync(join(w.localDir,'binding.json'),JSON.stringify(w.binding));
    const project=readFileSync(join(root,'.gacp','project.json')),context=readFileSync(join(root,'.gacp','context.md'));
    const api={fixedBlob:async(_owner,_repo,_sha,path)=>({bytes:path.endsWith('project.json')?project:context,mode:'100644'})};
    await assert.rejects(reviewAnchors(w,api,policyCommit,contextCommit,999));
    const result=await reviewAnchors(w,api,policyCommit,contextCommit,123);assert.equal(result.reviewed,true);assert.equal(result.execution_authorized,false);
    assert.equal(JSON.parse(readFileSync(join(w.localDir,'binding.json'),'utf8')).context_commit,contextCommit);
  }finally{rmSync(root,{recursive:true,force:true});}
});

test('H3 navigation reads reviewed fixed Git bytes and supports relation and continuation',async()=>{
  const root=mkdtempSync(join(tmpdir(),'gacp-nav-fixed-'));
  const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim();
  const w={root,owner:'example',repo:'sample',repoId:123,commonDir:root,localDir:join(root,'local'),identityFresh:true,binding:{reviewed:true,policy_commit:null,context_commit:null}};
  const base={actor:'github:user:123',defaultBranch:'trunk'};
  try{
    git('init');git('-c','user.name=Test','-c','user.email=test@example.invalid','commit','--allow-empty','-m','base');
    apply(w,base);git('add','.gacp/README.md','.gacp/project.json');git('-c','user.name=Test','-c','user.email=test@example.invalid','commit','-m','policy');
    const policyCommit=git('rev-parse','HEAD');
    apply(w,{...base,policyCommit});git('add','.gacp/context.md');git('-c','user.name=Test','-c','user.email=test@example.invalid','commit','-m','context');
    w.binding.policy_commit=policyCommit;w.binding.context_commit=git('rev-parse','HEAD');
    const a=await navigateFixed(w,'path:.gacp/',1);assert.equal(a.items.length,1);assert.equal(a.truncated,true);assert.equal(a.next_offset,1);
    const b=await navigateFixed(w,'path:.gacp/',1,a.next_offset);assert.equal(b.items.length,1);assert.notEqual(a.items[0].path,b.items[0].path);
    const relation=await navigateFixed(w,`relation:${policyCommit}`);assert.equal(relation.items.some(x=>x.path==='.gacp/context.md'),true);
    writeFileSync(join(root,'.gacp','context.md'),'uncommitted secret');
    const fixed=await navigateFixed(w,'uncommitted secret');assert.equal(fixed.items.length,0);
    assert.equal((await navigateFixed(w,'policy_ref')).items[0].source_ref,w.binding.context_commit);
  }finally{rmSync(root,{recursive:true,force:true});}
});

test('I5 apply consumes exactly the reviewed initialization plan bytes',()=>{const root=mkdtempSync(join(tmpdir(),'gacp-init-plan-'));const w={root,owner:'example',repo:'sample',repoId:123,commonDir:root,localDir:join(root,'local'),identityFresh:true,worktreeKey:'one',remoteUrl:'https://github.com/example/sample.git'};try{const plan=initFullPreview(w,{actor:'github:user:123',defaultBranch:'trunk'});assert.match(plan.plan_sha256,/^[0-9a-f]{64}$/);const expected=plan.entries.find(x=>x.path.endsWith('project.json')).content;assert.throws(()=>initFullApply({...w,repoId:999},plan));assert.throws(()=>initFullApply(w,{...plan,plan_sha256:'0'.repeat(64)}));writeFileSync(join(root,'.gacp-temp'),'unrelated');initFullApply(w,plan);assert.equal(readFileSync(join(root,'.gacp','project.json'),'utf8'),expected);assert.throws(()=>initFullApply(w,plan));}finally{rmSync(root,{recursive:true,force:true});}});

test('I5 dry-run workspace resolution leaves binding absent',async()=>{const root=mkdtempSync(join(tmpdir(),'gacp-init-readonly-'));const git=(...a)=>execFileSync('git',a,{cwd:root,encoding:'utf8'}).trim();try{git('init');git('-c','user.name=Test','-c','user.email=test@example.invalid','commit','--allow-empty','-m','base');git('remote','add','origin','https://github.com/example/sample.git');const w=await resolveWorkspace(root,undefined,{repo:async()=>({id:123,full_name:'example/sample'})},{persistBinding:false});assert.equal(w.repoId,123);assert.equal((initFullPreview(w,{actor:'github:user:123',defaultBranch:'main'})).binding_side_effect,false);assert.equal((await import('node:fs')).existsSync(join(w.localDir,'binding.json')),false);}finally{rmSync(root,{recursive:true,force:true});}});
