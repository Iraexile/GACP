import {GacpError} from './errors.js';
import {parseJsonObject,parseContextBlob} from './parse.js';
import {definitionHash} from './hash.js';
import {parseFixedBlobUrl,uniqueLink,verifyDefinitionArchive,verifyPolicyContextLinks} from './references.js';
import {replayTask} from './state.js';
import type {GithubRead,GithubIssue,GithubComment} from './github-read.js';
import type {Workspace} from './workspace.js';

type Projection={state:'proposed'|'unverified';evidence:'verified_task_created'|'unverified_claim';trust_source:'current_anchor'|'historical_anchor'|null;task_id:string|null;definition_sha256:string|null;event_id:string|null;archive_commit:string|null;unverified_event_claims:number;executable:false;errors:string[]};
const block=(body:string,marker:string)=>{
  const pattern=new RegExp(`${marker}\\s*\`\`\`json\\r?\\n([\\s\\S]*?)\\r?\\n\`\`\``,'g');
  const found=[...body.matchAll(pattern)];
  if(found.length!==1||body.split(marker).length!==2)throw new GacpError('INTEGRITY_ERROR',`Expected one ${marker} JSON block`);
  const parsed=parseJsonObject(found[0]![1]!);
  if(!parsed.ok)throw new GacpError(parsed.error.code,parsed.error.message);
  return parsed.value;
};

export async function projectIssue(w:Workspace,api:Pick<GithubRead,'fixedBlob'|'ref'>,issue:GithubIssue,comments:GithubComment[]):Promise<Projection>{
  const empty:Projection={state:'unverified',evidence:'unverified_claim',trust_source:null,task_id:null,definition_sha256:null,event_id:null,archive_commit:null,unverified_event_claims:comments.filter(c=>c.body.includes('<!-- gacp:event -->')).length,executable:false,errors:[]};
  if(!(issue.body??'').includes('<!-- gacp:task -->'))return empty;
  try{
    const task=block(issue.body!,'<!-- gacp:task -->');
    if(task.kind!=='task'||task.project_id!==`github:${w.repoId}`||task.issue_node_id!==issue.node_id||task.issue_url!==issue.html_url||task.title!==issue.title||task.actor!==`github:user:${issue.user.id}`||definitionHash(task)!==task.definition_sha256)throw new GacpError('INTEGRITY_ERROR','Issue task identity or definition hash differs');
    empty.task_id=String(task.id);empty.definition_sha256=String(task.definition_sha256);
    const marked=comments.filter(c=>c.body.includes('<!-- gacp:event -->'));
    const audit:string[]=[];
    const candidates:{comment:GithubComment;event:Record<string,unknown>}[]=[];
    for(const candidate of marked){
      try{
        const claimed=block(candidate.body,'<!-- gacp:event -->');
        if(claimed.event_type==='task.created'){
          if(claimed.actor!==task.actor||claimed.actor!==`github:user:${candidate.user.id}`){audit.push(`COMMENT_${candidate.id}: UNAUTHORIZED_ROOT_AUTHOR`);continue;}
          candidates.push({comment:candidate,event:claimed});
        }
      }catch(e){audit.push(`COMMENT_${candidate.id}: ${(e as {code?:string}).code??'SCHEMA_INVALID'}`);}
    }
    if(candidates.length!==1)throw new GacpError('INTEGRITY_ERROR','Exactly one task.created comment required');
    const {comment,event}=candidates[0]!;
    if(event.actor!==`github:user:${comment.user.id}`||event.project_id!==task.project_id||event.task_id!==task.id||event.definition_sha256!==task.definition_sha256)throw new GacpError('INTEGRITY_ERROR','task.created author or identity mismatch');
    const resolver=(owner:string,repo:string)=>owner.toLowerCase()===w.owner.toLowerCase()&&repo.toLowerCase()===w.repo.toLowerCase()?`github:${w.repoId}`:'untrusted';
    const archiveLink=uniqueLink(event,'gacp.definition'),loc=parseFixedBlobUrl(archiveLink.target);
    const retained=await api.ref(w.owner,w.repo,`gacp/definitions/${String(task.id).slice(9)}`);
    if(retained!==loc.commit)throw new GacpError('INTEGRITY_ERROR','Fixed definition archive is not retained by its task branch');
    const archive=await api.fixedBlob(loc.owner,loc.repo,loc.commit,loc.path);
    verifyDefinitionArchive(task,event,archive.bytes,resolver);
    const policyLoc=parseFixedBlobUrl(uniqueLink(event,'gacp.policy').target),contextLoc=parseFixedBlobUrl(uniqueLink(event,'gacp.context').target);
    const fixedSource=[policyLoc,contextLoc].every(x=>resolver(x.owner,x.repo)===`github:${w.repoId}`);
    const current=w.binding.reviewed&&policyLoc.commit===w.binding.policy_commit&&contextLoc.commit===w.binding.context_commit;
    const historical=(w.binding.trusted_anchor_history??[]).some(x=>x.policy_commit===policyLoc.commit&&x.context_commit===contextLoc.commit);
    if(!fixedSource||!current&&!historical)throw new GacpError('EVIDENCE_UNAVAILABLE','Historical policy/Context pair has no reviewed trust anchor');
    const policyBlob=await api.fixedBlob(w.owner,w.repo,policyLoc.commit,'.gacp/project.json');
    const contextBlob=await api.fixedBlob(w.owner,w.repo,contextLoc.commit,'.gacp/context.md');
    const policy=parseJsonObject(policyBlob.bytes.toString('utf8'));
    if(!policy.ok)throw new GacpError(policy.error.code,policy.error.message);
    const context=parseContextBlob(contextBlob.bytes);
    verifyPolicyContextLinks(event,undefined,context,policy.value,policyLoc.commit,contextLoc.commit,`github:user:${comment.user.id}`,resolver);
    const r=replayTask([event],{trustedActor:()=>true,verifyAuthorizationEvent:()=>true,validApproval:()=>false,validClaim:()=>false,validResult:()=>false,validResolution:()=>false,commentId:()=>comment.id});
    if(r.state!=='proposed'||r.errors.length||r.audit.length)throw new GacpError('INTEGRITY_ERROR','task.created replay failed');
    return {...empty,state:'proposed',evidence:'verified_task_created',trust_source:current?'current_anchor':'historical_anchor',event_id:String(event.id),archive_commit:loc.commit,unverified_event_claims:Math.max(0,marked.length-1),errors:audit};
  }catch(e){return {...empty,errors:[`${(e as {code?:string}).code??'EVIDENCE_UNAVAILABLE'}: ${(e as Error).message}`]};}
}
