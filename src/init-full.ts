import {randomUUID} from 'node:crypto';
import {existsSync,readFileSync,renameSync} from 'node:fs';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import YAML from 'yaml';
import {GacpError,requireThat} from './errors.js';
import {parseContextBlob,parseJsonObject} from './parse.js';
import {assertSafePath,safeWriteNew} from './safe-file.js';
import {sha256} from './hash.js';
import type {Workspace} from './workspace.js';
import type {GithubRead} from './github-read.js';

type InitOptions={actor:string;defaultBranch:string;policyCommit?:string};
export type InitPlan={format:1;repository:string;repo_id:number;root:string;remote_url:string|null;worktree_key:string|null;dirty:boolean|null;binding_side_effect:false;entries:{path:string;action:'create'|'unchanged'|'conflict'|'pending';content?:string;expected_exists:boolean;expected_sha256:string|null}[];progress:string;trusted:false;plan_sha256:string};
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
  const frozen=entries.map(e=>({...e,expected_exists:existsSync(e.path),expected_sha256:existsSync(e.path)?sha256(readFileSync(e.path)):null}));
  const unsigned={format:1 as const,repository:repoUrl(w),repo_id:w.repoId,root:w.root,remote_url:w.remoteUrl??null,worktree_key:w.worktreeKey??null,dirty,binding_side_effect:false as const,entries:frozen,progress:entries[2]!.action==='pending'?'pending_policy_review':'pending_context_review',trusted:false as const};
  return {...unsigned,plan_sha256:sha256(Buffer.from(JSON.stringify(unsigned),'utf8'))};
}

export function initFullApply(w:Workspace,plan:InitPlan){
  const {plan_sha256,...unsigned}=plan;
  requireThat(plan?.format===1&&plan_sha256===sha256(Buffer.from(JSON.stringify(unsigned),'utf8')),'INTEGRITY_ERROR','Initialization plan digest mismatch');
  requireThat(plan.repo_id===w.repoId&&plan.repository===repoUrl(w)&&plan.root===w.root&&plan.remote_url===(w.remoteUrl??null)&&plan.worktree_key===(w.worktreeKey??null),'CONFLICT','Initialization plan workspace identity mismatch');
  const expected=[join(w.root,'.gacp','README.md'),join(w.root,'.gacp','project.json'),join(w.root,'.gacp','context.md')];
  requireThat(plan.entries.length===3&&plan.entries.every((e,i)=>e.path===expected[i]),'INVALID_PATH','Initialization plan path mismatch');
  for(const e of plan.entries){assertSafePath(w.root,e.path);const now=existsSync(e.path);requireThat(now===e.expected_exists,'CONFLICT','Initialization target existence changed');if(now)requireThat(sha256(readFileSync(e.path))===e.expected_sha256,'CONFLICT','Initialization target bytes changed');if(e.action==='create')requireThat(!now&&typeof e.content==='string','INTEGRITY_ERROR','Create action lacks frozen content');}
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
  const history=[...(w.binding.trusted_anchor_history??[])];
  if(w.binding.reviewed&&w.binding.policy_commit&&w.binding.context_commit&&(w.binding.policy_commit!==policyCommit||w.binding.context_commit!==contextCommit))history.push({policy_commit:w.binding.policy_commit,context_commit:w.binding.context_commit,reviewed_at:w.binding.verified_at});
  const next={...w.binding,policy_commit:policyCommit,context_commit:contextCommit,reviewed:true,verified_at:new Date().toISOString(),trusted_anchor_history:history};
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
