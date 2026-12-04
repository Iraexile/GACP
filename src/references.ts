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
export function verifyDefinitionArchive(task:Obj,created:Obj,blob:Uint8Array,remoteRepoId:string):Obj {
  validateObject(task);validateObject(created);requireThat(task.kind==='task'&&created.kind==='event'&&created.event_type==='task.created','INTEGRITY_ERROR','Wrong objects');
  const link=uniqueLink(created,'gacp.definition');requireThat(link.project_id===task.project_id&&task.project_id===remoteRepoId,'INTEGRITY_ERROR','Repository mismatch');
  const loc=parseFixedBlobUrl(link.target),file=parseJsonStrict(Buffer.from(blob).toString('utf8')) as Obj;validateObject(file);
  const h=definitionHash(file);const uuid=String(task.id).replace('urn:uuid:','');
  requireThat(loc.path===`.gacp/definitions/${uuid}/${h}.json`,'INTEGRITY_ERROR','Archive path mismatch');
  requireThat(file.id===task.id&&file.project_id===task.project_id&&file.issue_node_id===task.issue_node_id&&file.issue_url===task.issue_url&&h===file.definition_sha256&&h===created.definition_sha256&&h===task.definition_sha256,'INTEGRITY_ERROR','Definition archive mismatch');
  return file;
}
export function verifyPolicyContextLinks(event:Obj,approval:Obj,context:Obj,policyCommit:string,contextCommit:string):void {
  for(const [relation,commit,file] of [['gacp.policy',policyCommit,'.gacp/project.json'],['gacp.context',contextCommit,'.gacp/context.md']] as const){
    const a=uniqueLink(event,relation),b=uniqueLink(approval,relation);requireThat(a.project_id===event.project_id&&b.project_id===event.project_id&&a.target===b.target,'APPROVAL_INVALID','Policy/context link mismatch');
    const loc=parseFixedBlobUrl(a.target);requireThat(loc.commit===commit&&loc.path===file,'APPROVAL_INVALID','Unpinned policy/context');
  }
  requireThat(context.policy_ref===policyCommit,'APPROVAL_INVALID','Context policy_ref mismatch');
}
export function verifyArtifactRef(ref:Obj,blob:Uint8Array,mode:number,expectedProject:string,expectedPath?:string):void {
  requireThat(ref.project_id===expectedProject,'INTEGRITY_ERROR','Artifact project mismatch');
  requireThat(validWirePath(ref.path)&&(!expectedPath||ref.path===expectedPath),'INVALID_PATH','Artifact path mismatch');
  requireThat(mode===0o100644||mode===0o100755,'INTEGRITY_ERROR','Artifact is not a regular Git blob');
  requireThat(sha256(blob)===ref.sha256,'INTEGRITY_ERROR','Raw blob digest mismatch');
}
