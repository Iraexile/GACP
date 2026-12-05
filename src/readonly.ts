import {existsSync,readFileSync,renameSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {randomUUID,createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {GithubRead,type GithubIssue,type GithubComment} from './github-read.js';
import {safeLocalText,privatePath,type Workspace} from './workspace.js';
import {GacpError} from './errors.js';
import {parseContextBlob,parseJsonObject} from './parse.js';
import {assertSafePath,safeMkdir,safeWriteNew} from './safe-file.js';
import {validWirePath} from './path.js';
import {projectIssue} from './projection.js';

const marker='<!-- gacp:event -->';
function taskDefinition(body:string|null,repoId:number,issue:{node_id:string;html_url:string;title:string}):{id:string|null;valid:boolean;error?:string}{
  if(!body?.includes('<!-- gacp:task -->'))return {id:null,valid:false};
  const blocks=[...body.matchAll(/<!-- gacp:task -->\s*```json\r?\n([\s\S]*?)\r?\n```/g)];
  if(blocks.length!==1||body.split('<!-- gacp:task -->').length!==2)return {id:null,valid:false,error:'TASK_BLOCK_AMBIGUOUS'};
  const parsed=parseJsonObject(blocks[0]![1]!);
  if(!parsed.ok)return {id:null,valid:false,error:parsed.error.code};
  const o=parsed.value;
  if(o.kind!=='task'||o.project_id!==`github:${repoId}`||o.issue_node_id!==issue.node_id||o.issue_url!==issue.html_url||o.title!==issue.title)return {id:null,valid:false,error:'TASK_ISSUE_IDENTITY_MISMATCH'};
  return {id:String(o.id),valid:true};
}

type IssueView={number:number;id:number;node_id:string;title:string;url:string;author:{id:number;login:string};created_at:string;updated_at:string;task_marker:boolean;task_definition:{id:string|null;valid:boolean;error?:string};projection:Awaited<ReturnType<typeof projectIssue>>;comment_count:number;event_count:number;comment_watermark:number|null;comment_sources:{id:number;url:string;author:{id:number;login:string};created_at:string;updated_at:string;body_sha256:string;event_marker:boolean}[]};
export type Snapshot={repo_id:number;worktree_key:string;remote:string;identity_fresh:boolean;source_refs:string[];fetched_at:string;stale:boolean;partial:boolean;issues:IssueView[];evidence_state:'unverified';executable:false;errors:string[]};

function issueView(w:Workspace,issue:GithubIssue,comments:GithubComment[],projection:IssueView['projection']):IssueView{
  return {number:issue.number,id:issue.id,node_id:issue.node_id,title:issue.title,url:issue.html_url,author:{id:issue.user.id,login:issue.user.login},created_at:issue.created_at,updated_at:issue.updated_at,task_marker:(issue.body??'').includes('<!-- gacp:task -->'),task_definition:taskDefinition(issue.body,w.repoId,issue),projection,comment_count:comments.length,event_count:comments.filter(c=>c.body.includes(marker)).length,comment_watermark:comments.length?Math.max(...comments.map(c=>c.id)):null,comment_sources:comments.map(c=>({id:c.id,url:c.html_url,author:{id:c.user.id,login:c.user.login},created_at:c.created_at,updated_at:c.updated_at,body_sha256:createHash('sha256').update(c.body).digest('hex'),event_marker:c.body.includes(marker)}))};
}

export async function readSnapshot(w:Workspace,api:GithubRead,cache=true):Promise<Snapshot>{
  const file=join(w.localDir,'cache','snapshot.json');
  const ledgerFile=join(w.localDir,'cache','history-alerts.json');
  try{
    let prior:Snapshot|null=null;
    if(cache&&existsSync(file)){assertSafePath(w.commonDir,file);prior=JSON.parse(readFileSync(file,'utf8')) as Snapshot;if(prior.repo_id!==w.repoId||prior.worktree_key!==w.worktreeKey||prior.remote!==w.remote)throw new GacpError('INTEGRITY_ERROR','Cached history identity mismatch');}
    let ledger:{repo_id:number;worktree_key:string;remote:string;alerts:Record<string,string[]>}={repo_id:w.repoId,worktree_key:w.worktreeKey,remote:w.remote,alerts:{}};
    if(cache&&existsSync(ledgerFile)){
      assertSafePath(w.commonDir,ledgerFile);
      try{ledger=JSON.parse(readFileSync(ledgerFile,'utf8')) as typeof ledger;}catch{throw new GacpError('INTEGRITY_ERROR','Historical alert ledger corrupt');}
      if(ledger.repo_id!==w.repoId||ledger.worktree_key!==w.worktreeKey||ledger.remote!==w.remote||!ledger.alerts||typeof ledger.alerts!=='object'||Array.isArray(ledger.alerts)||!Object.values(ledger.alerts).every(x=>Array.isArray(x)&&x.every(y=>typeof y==='string')))
        throw new GacpError('INTEGRITY_ERROR','Historical alert ledger identity or structure mismatch');
    }
    const list=await api.issues(w.owner,w.repo);
    let partial=list.partial;
    const issues:IssueView[]=[];
    const errors:string[]=list.error?[`ISSUES: ${list.error}`]:[];
    for(const issue of list.items){
      let comments:{items:GithubComment[];partial:boolean;pages:number;error?:string};
      try{comments=await api.comments(w.owner,w.repo,issue.number);partial ||= comments.partial;if(comments.error)errors.push(`Issue #${issue.number}: ${comments.error}`);}
      catch(e){partial=true;errors.push(`Issue #${issue.number}: ${(e as Error).message}`);comments={items:[],partial:true,pages:0};}
      let projection=await projectIssue(w,api,issue,comments.items);
      if(comments.partial&&projection.evidence==='verified_task_created')projection={...projection,evidence:'unverified_claim',state:'unverified',errors:[...projection.errors,'COMMENT_PAGINATION_PARTIAL']};
      const view=issueView(w,issue,comments.items,projection),old=prior?.issues.find(x=>x.number===issue.number);
      const anomalies:string[]=[];
      for(const c of view.comment_sources)if(c.event_marker&&c.updated_at!==c.created_at)anomalies.push(`COMMENT_EDITED:${c.id}`);
      if(old){
        if(old.comment_watermark!==null&&(view.comment_watermark===null||view.comment_watermark<old.comment_watermark))anomalies.push('COMMENT_WATERMARK_REGRESSED');
        for(const previous of old.comment_sources.filter(c=>c.event_marker)){
          const current=view.comment_sources.find(c=>c.id===previous.id);
          if(!current)anomalies.push(`COMMENT_MISSING:${previous.id}`);
          else if(!previous.body_sha256||previous.body_sha256!==current.body_sha256||previous.updated_at!==current.updated_at||previous.author.id!==current.author.id)anomalies.push(`COMMENT_CHANGED:${previous.id}`);
        }
      }
      const key=String(issue.number);
      const retained=[...new Set([...(ledger.alerts[key]??[]),...anomalies])];
      if(retained.length){ledger.alerts[key]=retained;partial=true;view.projection={...view.projection,state:'unverified',evidence:'unverified_claim',trust_source:null,errors:[...view.projection.errors,...retained]};errors.push(`Issue #${issue.number}: ${retained.join(',')}`);}
      issues.push(view);
    }
    if(cache&&Object.keys(ledger.alerts).length){safeMkdir(w.commonDir,dirname(ledgerFile));assertSafePath(w.commonDir,ledgerFile);const temp=`${ledgerFile}.${randomUUID()}.tmp`;safeWriteNew(w.commonDir,temp,JSON.stringify(ledger));assertSafePath(w.commonDir,ledgerFile);renameSync(temp,ledgerFile);}
    const s:Snapshot={repo_id:w.repoId,worktree_key:w.worktreeKey,remote:w.remote,identity_fresh:w.identityFresh,source_refs:[`https://github.com/${w.owner}/${w.repo}/issues`,w.head],fetched_at:new Date().toISOString(),stale:!w.identityFresh,partial:partial||!w.identityFresh,issues,evidence_state:'unverified',executable:false,errors};
    if(cache){try{safeMkdir(w.commonDir,dirname(file));assertSafePath(w.commonDir,file);const temp=`${file}.${randomUUID()}.tmp`;safeWriteNew(w.commonDir,temp,JSON.stringify(s));assertSafePath(w.commonDir,file);renameSync(temp,file);}catch(e){s.errors.push(`CACHE_WRITE_FAILED: ${(e as Error).message}`);}}
    return s;
  }catch(e){
    if(cache&&existsSync(file)){
      try{
        assertSafePath(w.commonDir,file);
        const prior=JSON.parse(readFileSync(file,'utf8')) as Snapshot;
        if(prior.repo_id!==w.repoId||prior.worktree_key!==w.worktreeKey||prior.remote!==w.remote||!Array.isArray(prior.issues)||!Array.isArray(prior.errors)||prior.evidence_state!=='unverified')throw new GacpError('INTEGRITY_ERROR','Cached snapshot identity or structure mismatch');
        return {...prior,identity_fresh:false,stale:true,partial:true,executable:false,issues:prior.issues.map(i=>({...i,projection:{...i.projection,state:'unverified',evidence:'unverified_claim',executable:false,errors:[...i.projection.errors,'CACHE_ONLY_NOT_REVERIFIED']}})),errors:[...prior.errors,`LIVE_READ_FAILED: ${(e as Error).message}`]};
      }catch(cacheError){if(cacheError instanceof GacpError)throw cacheError;throw new GacpError('INTEGRITY_ERROR','Cached snapshot corrupt');}
    }
    throw e;
  }
}

export async function navigate(w:Workspace,query:string,limit=20){
  if(limit<1||limit>100)throw new GacpError('INVALID_SCOPE','Limit must be 1..100');
  const tracked=execFileSync('git',['ls-files','-z'],{cwd:w.root}).toString('utf8').split('\0').filter(Boolean);
  const paths=new Set(tracked.filter(p=>p.startsWith('.gacp/')&&/\.(md|json)$/i.test(p)));
  try{const context=parseContextBlob(Buffer.from(safeLocalText(w,'.gacp/context.md')));for(const p of context.important_files as unknown[])if(typeof p==='string'&&tracked.includes(p))paths.add(p);}catch{}
  const hits:{path:string;line:number;snippet:string;source_ref:string}[]=[];
  let partial=false,bytes=0;
  for(const path of [...paths].sort()){
    try{const content=safeLocalText(w,path);bytes+=Buffer.byteLength(content);if(bytes>10*1024*1024){partial=true;break;}let source_ref=w.head;try{execFileSync('git',['diff','--quiet','HEAD','--',path],{cwd:w.root});}catch{source_ref='local/uncommitted';}content.split(/\r?\n/).forEach((line,i)=>{if(path.includes(query)||line.includes(query))hits.push({path,line:i+1,snippet:line.slice(0,240),source_ref});});}catch{partial=true;}
  }
  hits.sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:a.line-b.line);
  const fetched_at=new Date().toISOString(),indexFile=join(w.localDir,'index',createHash('sha256').update(query).digest('hex')+'.json');
  try{safeMkdir(w.commonDir,dirname(indexFile));assertSafePath(w.commonDir,indexFile);const temp=indexFile+'.'+randomUUID()+'.tmp';safeWriteNew(w.commonDir,temp,JSON.stringify({repo_id:w.repoId,source_ref:w.head,query,fetched_at,partial,items:hits}));assertSafePath(w.commonDir,indexFile);renameSync(temp,indexFile);}catch{partial=true;}
  return {repo_id:w.repoId,fetched_at,stale:false,partial,truncated:hits.length>limit,items:hits.slice(0,limit),evidence_state:'local_only',executable:false};
}

const gitBytes=(root:string,...args:string[])=>execFileSync('git',args,{cwd:root,timeout:10000,maxBuffer:1024*1024+1});
function relationMatches(value:unknown,needle:string):boolean{
  if(!value||typeof value!=='object')return false;
  if(Array.isArray(value))return value.some(x=>relationMatches(x,needle));
  for(const [key,v] of Object.entries(value)){
    if(['task_id','id','target','project_id','policy_ref','claim_ref'].includes(key)&&v===needle)return true;
    if(['links','tasks','dependencies','related_files','supersedes'].includes(key)&&relationMatches(v,needle))return true;
  }
  return false;
}

export async function navigateFixed(w:Workspace,query:string,limit=20,offset=0){
  if(!w.binding?.reviewed||!w.binding.context_commit||!w.binding.policy_commit)throw new GacpError('EVIDENCE_UNAVAILABLE','No reviewed fixed context source; use --local for explicit working-tree inspection');
  if(!Number.isSafeInteger(limit)||limit<1||limit>100||!Number.isSafeInteger(offset)||offset<0)throw new GacpError('INVALID_SCOPE','Limit must be 1..100 and offset nonnegative');
  const commit=w.binding.context_commit;
  const raw=gitBytes(w.root,'ls-tree','-r','-z',commit);
  const files=new Map<string,{mode:string;sha:string}>();
  for(const entry of raw.toString('utf8').split('\0').filter(Boolean)){const m=/^(\d+) blob ([0-9a-f]{40})\t(.+)$/.exec(entry);if(m)files.set(m[3]!,{mode:m[1]!,sha:m[2]!});}
  const contextEntry=files.get('.gacp/context.md');
  if(!contextEntry||!['100644','100755'].includes(contextEntry.mode))throw new GacpError('EVIDENCE_UNAVAILABLE','Fixed context blob absent');
  const contextBytes=gitBytes(w.root,'show',`${commit}:.gacp/context.md`),context=parseContextBlob(contextBytes);
  if(context.project_id!==`github:${w.repoId}`||context.policy_ref!==w.binding.policy_commit)throw new GacpError('INTEGRITY_ERROR','Fixed context does not match binding');
  const paths=new Set([...files.keys()].filter(p=>p.startsWith('.gacp/')&&/\.(md|json)$/i.test(p)));
  for(const p of context.important_files as unknown[])if(typeof p==='string'&&files.has(p))paths.add(p);
  const hits:{project_id:string;path:string;line:number;snippet:string;source_ref:string;blob_sha:string;object_id:string|null;freshness:'fixed_reviewed'}[]=[];
  const skipped:{path:string;reason:string}[]=[];
  let bytes=0;
  const kind=query.startsWith('path:')?'path':query.startsWith('relation:')?'relation':query.startsWith('title:')?'title':'text';
  const needle=kind==='text'?query:query.slice(kind.length+1);
  for(const path of [...paths].sort()){
    const info=files.get(path)!;
    if(!validWirePath(path)||privatePath(path)||!['100644','100755'].includes(info.mode)){skipped.push({path,reason:'DENIED_PATH_OR_MODE'});continue;}
    let content:Buffer;
    try{content=gitBytes(w.root,'show',`${commit}:${path}`);}catch{skipped.push({path,reason:'BLOB_UNAVAILABLE_OR_OVERSIZE'});continue;}
    bytes+=content.length;
    if(content.length>1024*1024||bytes>10*1024*1024){skipped.push({path,reason:'SIZE_LIMIT'});continue;}
    const text=content.toString('utf8'),lines=text.split(/\r?\n/);
    let parsed:Record<string,unknown>|null=null;
    try{parsed=path.endsWith('.json')?JSON.parse(text):text.startsWith('---\n')?parseContextBlob(content):null;}catch{}
    const object_id=typeof parsed?.id==='string'?parsed.id:null;
    const add=(line:number,snippet:string)=>hits.push({project_id:`github:${w.repoId}`,path,line,snippet:snippet.slice(0,240),source_ref:commit,blob_sha:info.sha,object_id,freshness:'fixed_reviewed'});
    if(kind==='path'){if(path.startsWith(needle))add(0,path);}
    else if(kind==='relation'){if(relationMatches(parsed,needle))add(0,`relation:${needle}`);}
    else if(kind==='title'){if(typeof parsed?.title==='string'&&parsed.title.includes(needle))add(0,parsed.title);else lines.forEach((line,i)=>{if(/^#\s/.test(line)&&line.includes(needle))add(i+1,line);});}
    else lines.forEach((line,i)=>{if(path.includes(needle)||line.includes(needle))add(i+1,line);});
  }
  hits.sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:a.line-b.line);
  return {repo_id:w.repoId,fetched_at:new Date().toISOString(),stale:!w.identityFresh,partial:skipped.length>0,truncated:hits.length>offset+limit,next_offset:hits.length>offset+limit?offset+limit:null,items:hits.slice(offset,offset+limit),skipped,evidence_state:'fixed_source_only',executable:false};
}
