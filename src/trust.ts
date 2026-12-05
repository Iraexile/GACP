import { requireThat } from './errors.js';
import { definitionHash, objectSha256, sha256 } from './hash.js';
import { scopeSubset, pathAllowed, type Scope } from './path.js';
import { parseJsonStrict, parseContextBlob, validateObject } from './parse.js';
import { isDeepStrictEqual } from 'node:util';
import type { Replay } from './state.js';
type Obj=Record<string,any>;
export type Evidence={task:Obj;archive:Obj;issue:{id:string;url:string;title:string};approval:Obj;policy:Obj;context:Obj;policyCommit:string;contextCommit:string;trustedPolicyCommit:string;currentPolicyCommit:string;currentContextCommit:string;currentPolicyTrusted:boolean;currentContextTrusted:boolean;policyBlob:Uint8Array;contextBlob:Uint8Array;currentPolicyBlob:Uint8Array;currentContextBlob:Uint8Array;authorizationReceiptVerified:boolean;claim?:Obj;result?:Obj};
export function verifyEvidence(x:Evidence):void {
 for(const o of [x.task,x.archive,x.approval,x.policy,x.context,...(x.claim?[x.claim]:[]),...(x.result?[x.result]:[])])validateObject(o);
 requireThat(x.task.id===x.archive.id&&x.task.project_id===x.archive.project_id&&x.task.id===x.approval.task_id&&x.task.project_id===x.approval.project_id,'INTEGRITY_ERROR','Task/project relationship mismatch');
 requireThat(x.task.issue_node_id===x.issue.id&&x.task.issue_url===x.issue.url&&x.task.title===x.issue.title,'INTEGRITY_ERROR','Issue identity mismatch');
 const h=definitionHash(x.archive);requireThat(h===x.archive.definition_sha256&&h===x.task.definition_sha256,'INTEGRITY_ERROR','Archive/hash mismatch');
 requireThat(definitionHash(x.task)===h,'APPROVAL_INVALID','Task definition changed');
 requireThat(x.approval.definition_sha256===h&&x.approval.scope.project_id===x.task.project_id,'APPROVAL_INVALID','Approval binding mismatch');
 requireThat(x.context.policy_ref===x.policyCommit&&x.policyCommit===x.trustedPolicyCommit&&x.policy.project_id===x.task.project_id&&x.context.project_id===x.task.project_id,'APPROVAL_INVALID','Policy/context trust anchor mismatch');
  requireThat(x.policyBlob instanceof Uint8Array&&x.contextBlob instanceof Uint8Array&&x.currentPolicyBlob instanceof Uint8Array&&x.currentContextBlob instanceof Uint8Array,'APPROVAL_INVALID','Raw policy/context blobs required');
  requireThat(JSON.stringify(parseJsonStrict(Buffer.from(x.policyBlob).toString('utf8')))===JSON.stringify(x.policy),'APPROVAL_INVALID','Policy object differs from pinned raw blob');
  requireThat(isDeepStrictEqual(parseContextBlob(x.contextBlob),x.context),'APPROVAL_INVALID','Context object differs from pinned Front Matter');
 const policyScope:Scope={project_id:x.policy.project_id,operations:x.policy.execution_policy.allowed_operations,paths:x.policy.execution_policy.allowed_paths};
 requireThat(scopeSubset(x.approval.scope,policyScope),'INVALID_SCOPE','Approval exceeds policy');
 if(x.claim)requireThat(x.claim.task_id===x.task.id&&x.claim.project_id===x.task.project_id&&x.claim.definition_sha256===h&&x.claim.approval_id===x.approval.id&&x.claim.attempt===x.approval.attempt,'INTEGRITY_ERROR','Claim binding mismatch');
 if(x.result)requireThat(x.result.task_id===x.task.id&&x.result.project_id===x.task.project_id&&x.result.definition_sha256===h&&x.result.approval_id===x.approval.id&&x.result.attempt===x.approval.attempt,'INTEGRITY_ERROR','Result binding mismatch');
}
export type Gate={allowed:boolean;reason:string};
export type LocalConfirmation={task_id:string;project_id:string;definition_sha256:string;attempt:number;scope:Scope;risk:string;expires_at:string;actor:string;receipt_id:string};
export function executionGate(x:Evidence,replay:Replay,now:string,requested:{operation:string;paths:string[]},mode:'supervised'|'conditional'|'autonomous'='supervised',local?:LocalConfirmation,verifyLocal?:(receipt:LocalConfirmation)=>boolean):Gate {
 try { verifyEvidence(x);
  requireThat(!replay.conflict&&replay.errors.length===0,'INTEGRITY_ERROR','Unresolved or invalid event history');
  requireThat(replay.project_id===x.task.project_id&&replay.task_id===x.task.id&&replay.definition_sha256===x.task.definition_sha256&&replay.approval_id===x.approval.id&&replay.approval_sha256===objectSha256(x.approval),'APPROVAL_INVALID','Replay identity or effective approval content mismatch');
  requireThat(mode==='supervised','APPROVAL_INVALID','Automatic execution mode not enabled');
  const l=local;
  requireThat(x.authorizationReceiptVerified&&l&&verifyLocal?.(l)&&l.task_id===x.task.id&&l.project_id===x.task.project_id&&l.definition_sha256===x.task.definition_sha256&&l.attempt===x.approval.attempt&&l.risk===x.approval.risk&&l.expires_at===x.approval.expires_at&&l.actor===x.approval.approved_by&&JSON.stringify(l.scope)===JSON.stringify(x.approval.scope),'APPROVAL_INVALID','Trusted wire approval and bound local supervised confirmation both required');
  requireThat(replay.state==='ready'||replay.state==='claimed'||replay.state==='running','APPROVAL_INVALID','Task not executable');
  requireThat(replay.attempt===x.approval.attempt,'STALE_ATTEMPT','Old attempt');
  const n=Date.parse(now);requireThat(Number.isFinite(n)&&n>=Date.parse(x.approval.approved_at)&&n<Date.parse(x.approval.expires_at),'APPROVAL_INVALID','Approval expired');
  requireThat(sha256(x.policyBlob)===sha256(x.currentPolicyBlob)&&sha256(x.contextBlob)===sha256(x.currentContextBlob),'APPROVAL_INVALID','Current policy/context raw blob changed');
  requireThat((x.currentPolicyCommit===x.policyCommit||x.currentPolicyTrusted)&&(x.currentContextCommit===x.contextCommit||x.currentContextTrusted),'APPROVAL_INVALID','New policy/context commit not trusted');
  requireThat(x.approval.scope.operations.includes(requested.operation),'INVALID_SCOPE','Operation outside scope');
  const policy:Scope={project_id:x.policy.project_id,operations:x.policy.execution_policy.allowed_operations,paths:x.policy.execution_policy.allowed_paths};
  requireThat(requested.paths.every(p=>pathAllowed(p,x.approval.scope,policy,policy)),'INVALID_SCOPE','Path outside scope');
  return {allowed:true,reason:'allowed'};
 }catch(e){return {allowed:false,reason:(e as Error).message};}
}
