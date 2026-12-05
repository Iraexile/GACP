import {randomUUID} from 'node:crypto';
import {existsSync,readFileSync,renameSync} from 'node:fs';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import YAML from 'yaml';
import {GacpError,requireThat} from './errors.js';
import {parseContextBlob,parseJsonObject} from './parse.js';
import {assertSafePath,safeWriteNew} from './safe-file.js';
import type {Workspace} from './workspace.js';
import type {GithubRead} from './github-read.js';

type InitOptions={actor:string;defaultBranch:string;policyCommit?:string};
const projectId=(w:Workspace)=>`github:${w.repoId}`;
const repoUrl=(w:Workspace)=>`https://github.com/${w.owner}/${w.repo}`;
const readme=(w:Workspace)=>`# GACP workspace\n\nProject: ${repoUrl(w)} (repository ID ${w.repoId})\n\nStart with [Context](context.md), then review [Project policy](project.json), decisions and results. Tasks and effective events are authoritative in GitHub Issues. This workspace is a draft until the policy and Context are reviewed at fixed commits.\n`;
const project=(w:Workspace,actor:string,defaultBranch:string)=>({protocol:'gacp/v1',schema_version:'1.0.0',kind:'project',id:`urn:uuid:${randomUUID()}`,project_id:projectId(w),created_at:new Date().toISOString(),source_agent:'gacp-cli',actor,links:[],repository:repoUrl(w),default_branch:defaultBranch,approvers:[actor],reviewers:[actor],execution_policy:{verification:'reviewer_required',allowed_operations:['read'],allowed_paths:['.gacp/**']}});
const context=(w:Workspace,actor:string,policyCommit:string)=>({protocol:'gacp/v1',schema_version:'1.0.0',kind:'context',id:`urn:uuid:${randomUUID()}`,project_id:projectId(w),created_at:new Date().toISOString(),source_agent:'gacp-cli',actor,links:[],background:'Describe this project after review.',goals:['Record project goals after review.'],constraints:['No execution authorization from this draft.'],important_files:['.gacp/README.md','.gacp/project.json'],work_summary:'Initialization draft; no task execution.',repository:repoUrl(w),policy_ref:policyCommit});

export function initFullPreview(w:Workspace,opts:InitOptions){
  requireThat(/^github:user:[1-9][0-9]*$/.test(opts.actor),'SCHEMA_INVALID','A GitHub account actor is required for the draft');
  requireThat(/^[A-Za-z0-9._/-]+$/.test(opts.defaultBranch)&&!opts.defaultBranch.startsWith('/')&&!opts.defaultBranch.endsWith('/'),'SCHEMA_INVALID','Valid default branch required');
  if(opts.policyCommit)requireThat(/^[0-9a-f]{40}$/.test(opts.policyCommit),'SCHEMA_INVALID','policyCommit must be a fixed SHA');
  const entries:{path:string;action:'create'|'unchanged'|'conflict'|'pending';content?:string}[]=[];
  const readmePath=join(w.root,'.gacp','README.md');
  const projectPath=join(w.root,'.gacp','project.json');
  const contextPath=join(w.root,'.gacp','context.md');
  for(const path of [readmePath,projectPath,contextPath])assertSafePath(w.root,path);
  const rb=readme(w);
  entries.push({path:readmePath,action:!existsSync(readmePath)?'create':readFileSync(readmePath,'utf8')===rb?'unchanged':'conflict',content:rb});
  if(existsSync(projectPath)){
    const raw=readFileSync(projectPath,'utf8'),parsed=parseJsonObject(raw);
    const accepted=parsed.ok&&parsed.value.kind==='project'&&parsed.value.project_id===projectId(w)&&parsed.value.repository===repoUrl(w);
    entries.push({path:projectPath,action:accepted?'unchanged':'conflict'});
  }else entries.push({path:projectPath,action:'create',content:JSON.stringify(project(w,opts.actor,opts.defaultBranch),null,2)+'\n'});
  if(existsSync(contextPath)){
    const raw=readFileSync(contextPath),parsed=(()=>{try{return parseContextBlob(raw);}catch{return null;}})();
    const accepted=parsed?.project_id===projectId(w)&&parsed?.repository===repoUrl(w)&&(!opts.policyCommit||parsed?.policy_ref===opts.policyCommit);
    entries.push({path:contextPath,action:accepted?'unchanged':'conflict'});
  }else if(opts.policyCommit){
    const obj=context(w,opts.actor,opts.policyCommit);
    entries.push({path:contextPath,action:'create',content:`---\n${YAML.stringify(obj).trimEnd()}\n---\n\n# Project context\n\nReview and replace draft background, goals, constraints, and work summary.\n`});
  }else entries.push({path:contextPath,action:'pending'});
  let dirty:boolean|null=null;
  try{dirty=execFileSync('git',['status','--porcelain'],{cwd:w.root,encoding:'utf8',stdio:['ignore','pipe','ignore']}).length>0;}catch{}
  return {repository:repoUrl(w),repo_id:w.repoId,dirty,entries,progress:entries[2]!.action==='pending'?'pending_policy_review':'pending_context_review',trusted:false};
}

export function initFullApply(w:Workspace,opts:InitOptions){
  const plan=initFullPreview(w,opts);
  requireThat(!plan.entries.some(e=>e.action==='conflict'),'CONFLICT','Existing GACP file differs; no file overwritten');
  const created:string[]=[];
  try{for(const e of plan.entries)if(e.action==='create'){safeWriteNew(w.root,e.path,e.content!);created.push(e.path);}}
  catch(e){throw new GacpError('EVIDENCE_UNAVAILABLE',`Initialization stopped after ${created.length} new files: ${(e as Error).message}`);}
  return {...plan,created,applied:true};
}

export async function reviewAnchors(w:Workspace,api:Pick<GithubRead,'fixedBlob'>,policyCommit:string,contextCommit:string,confirmedRepoId:number){
  requireThat(w.identityFresh&&w.repoId===confirmedRepoId,'APPROVAL_INVALID','Fresh repository ID confirmation required');
  requireThat(/^[0-9a-f]{40}$/.test(policyCommit)&&/^[0-9a-f]{40}$/.test(contextCommit),'SCHEMA_INVALID','Fixed commit SHAs required');
  const pb=await api.fixedBlob(w.owner,w.repo,policyCommit,'.gacp/project.json');
  const cb=await api.fixedBlob(w.owner,w.repo,contextCommit,'.gacp/context.md');
  requireThat(pb.mode==='100644'&&cb.mode==='100644','INTEGRITY_ERROR','Policy and Context must be regular nonexecutable Git blobs');
  const p=parseJsonObject(pb.bytes.toString('utf8'));
  requireThat(p.ok,'SCHEMA_INVALID',p.ok?'':p.error.message);
  const c=parseContextBlob(cb.bytes);
  requireThat(p.value.kind==='project'&&p.value.project_id===projectId(w)&&p.value.repository===repoUrl(w),'INTEGRITY_ERROR','Fixed policy identity mismatch');
  requireThat(c.kind==='context'&&c.project_id===projectId(w)&&c.repository===repoUrl(w)&&c.policy_ref===policyCommit,'INTEGRITY_ERROR','Fixed Context identity or policy anchor mismatch');
  const next={...w.binding,policy_commit:policyCommit,context_commit:contextCommit,reviewed:true,verified_at:new Date().toISOString()};
  const target=join(w.localDir,'binding.json'),temp=`${target}.${randomUUID()}.tmp`;
  assertSafePath(w.commonDir,target);
  const prior=readFileSync(target,'utf8');
  requireThat(JSON.stringify(JSON.parse(prior))===JSON.stringify(w.binding),'CONFLICT','Binding changed since workspace resolution');
  safeWriteNew(w.commonDir,temp,JSON.stringify(next));assertSafePath(w.commonDir,target);
  requireThat(readFileSync(target,'utf8')===prior,'CONFLICT','Binding changed during anchor review');
  renameSync(temp,target);
  w.binding=next;
  return {repo_id:w.repoId,policy_commit:policyCommit,context_commit:contextCommit,reviewed:true,source:'fixed_remote_blobs_plus_local_confirmation',execution_authorized:false};
}
