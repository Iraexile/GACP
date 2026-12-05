import { requireThat } from './errors.js';
import { definitionHash, sha256 } from './hash.js';
import { validWirePath } from './path.js';
import { parseJsonStrict, validateObject } from './parse.js';
type Obj=Record<string,any>;
export function parseFixedBlobUrl(value:string):{owner:string;repo:string;commit:string;path:string} {
  const u=new URL(value);requireThat(u.protocol==='https:'&&u.hostname==='github.com'&&!u.search&&!u.hash,'INTEGRITY_ERROR','Not a fixed GitHub blob URL');
  const parts=u.pathname.split('/').slice(1);requireThat(parts.length>=5&&parts[2]==='blob'&&/^[0-9a-f]{40}$/.test(parts[3]??''),'INTEGRITY_ERROR','Blob URL must pin a full commit');
  const decoded=parts.slice(4).map(p=>{requireThat(!/%2f|%5c/i.test(p),'INVALID_PATH','Encoded separator');try{return decodeURIComponent(p);}catch{throw new Error('Bad URL encoding');}}).join('/');
  requireThat(validWirePath(decoded),'INVALID_PATH','Invalid blob path');return {owner:parts[0]!,repo:parts[1]!,commit:parts[3]!,path:decoded};
}
export function uniqueLink(o:Obj,relation:string):{project_id:string;target:string} {
  const found=o.links?.filter((l:Obj)=>l.relation===relation)??[];requireThat(found.length===1,'INTEGRITY_ERROR',`Expected one ${relation} link`);return found[0];
}
export type RepositoryIdResolver=(owner:string,repo:string)=>string;
export function verifyDefinitionArchive(task:Obj,created:Obj,blob:Uint8Array,resolveRepositoryId:RepositoryIdResolver):Obj {
  validateObject(task);validateObject(created);requireThat(task.kind==='task'&&created.kind==='event'&&created.event_type==='task.created','INTEGRITY_ERROR','Wrong objects');
  requireThat(created.project_id===task.project_id&&created.task_id===task.id&&created.payload?.task?.project_id===task.project_id&&created.payload?.task?.id===task.id,'INTEGRITY_ERROR','task.created identity mismatch');
  const link=uniqueLink(created,'gacp.definition');
  const loc=parseFixedBlobUrl(link.target);
  requireThat(link.project_id===task.project_id&&resolveRepositoryId(loc.owner,loc.repo)===task.project_id,'INTEGRITY_ERROR','Archive URL repository identity mismatch');
  const issue=new URL(task.issue_url);const issueParts=issue.pathname.split('/').filter(Boolean);
  requireThat(issue.protocol==='https:'&&issue.hostname==='github.com'&&issueParts[0]===loc.owner&&issueParts[1]===loc.repo,'INTEGRITY_ERROR','Archive URL differs from task Issue repository');
  const file=parseJsonStrict(Buffer.from(blob).toString('utf8')) as Obj;validateObject(file);
  const h=definitionHash(file);const uuid=String(task.id).replace('urn:uuid:','');
  requireThat(loc.path===`.gacp/definitions/${uuid}/${h}.json`,'INTEGRITY_ERROR','Archive path mismatch');
  requireThat(file.id===task.id&&file.project_id===task.project_id&&file.issue_node_id===task.issue_node_id&&file.issue_url===task.issue_url&&h===file.definition_sha256&&h===created.definition_sha256&&h===task.definition_sha256,'INTEGRITY_ERROR','Definition archive mismatch');
  return file;
}
export function verifyPolicyContextLinks(event:Obj,approval:Obj|undefined,context:Obj,policy:Obj,policyCommit:string,contextCommit:string,actualActor:string,resolveRepositoryId:RepositoryIdResolver):void {
  validateObject(event);validateObject(policy);validateObject(context);if(approval)validateObject(approval);
  requireThat(policy.project_id===event.project_id&&context.project_id===event.project_id,'APPROVAL_INVALID','Policy/context project mismatch');
  requireThat(event.actor===actualActor,'APPROVAL_INVALID','Event actor differs from actual author');
  if(approval)requireThat(approval.kind==='approval'&&event.payload?.approval?.id===approval.id&&event.approval_id===approval.id&&approval.project_id===event.project_id&&approval.task_id===event.task_id&&approval.definition_sha256===event.definition_sha256&&approval.attempt===event.attempt&&approval.approved_by===actualActor&&approval.actor===actualActor,'APPROVAL_INVALID','Approval/event/principal relationship mismatch');
  if(event.event_type!=='task.created'){
    const authorized=event.event_type?.startsWith('verification.')?policy.reviewers:policy.approvers;
    requireThat(Array.isArray(authorized)&&authorized.includes(actualActor),'APPROVAL_INVALID','Actual author lacks policy role');
  }
  const principal=event.payload?.approval?.approved_by??event.payload?.approved_by??event.payload?.revoked_by??event.payload?.verified_by??event.payload?.resolved_by;
  if(principal!==undefined)requireThat(principal===actualActor,'APPROVAL_INVALID','Payload principal differs from actual author');
  for(const [relation,commit,file] of [['gacp.policy',policyCommit,'.gacp/project.json'],['gacp.context',contextCommit,'.gacp/context.md']] as const){
    const a=uniqueLink(event,relation);requireThat(a.project_id===event.project_id,'APPROVAL_INVALID','Policy/context project mismatch');
    if(approval){const b=uniqueLink(approval,relation);requireThat(b.project_id===event.project_id&&a.target===b.target,'APPROVAL_INVALID','Policy/context link mismatch');}
    const loc=parseFixedBlobUrl(a.target);requireThat(loc.commit===commit&&loc.path===file&&resolveRepositoryId(loc.owner,loc.repo)===event.project_id,'APPROVAL_INVALID','Untrusted policy/context source');
  }
  requireThat(context.project_id===event.project_id&&context.policy_ref===policyCommit,'APPROVAL_INVALID','Context policy_ref mismatch');
}
export function verifyArtifactRef(ref:Obj,blob:Uint8Array,mode:number,expectedProject:string,expectedPath:string):void {
  requireThat(ref.project_id===expectedProject,'INTEGRITY_ERROR','Artifact project mismatch');
  requireThat(validWirePath(ref.path)&&ref.path===expectedPath,'INVALID_PATH','Artifact path mismatch');
  requireThat(mode===0o100644||mode===0o100755,'INTEGRITY_ERROR','Artifact is not a regular Git blob');
  const lfsSignature=Buffer.from('version https://git-lfs.github.com/spec/v1\n');
  requireThat(!Buffer.from(blob).subarray(0,lfsSignature.length).equals(lfsSignature),'INTEGRITY_ERROR','LFS pointer is not artifact content');
  requireThat(sha256(blob)===ref.sha256,'INTEGRITY_ERROR','Raw blob digest mismatch');
}
