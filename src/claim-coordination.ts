import {existsSync,readFileSync,openSync,writeFileSync,fsyncSync,closeSync} from 'node:fs';
import {join} from 'node:path';
import {validateObject} from './parse.js';
import {objectSha256} from './hash.js';
import {assertSafePath} from './safe-file.js';
import {requireThat,GacpError} from './errors.js';
import {lockKey,type ProcessLock} from './process-lock.js';
type Obj=Record<string,any>;
export type Candidate={repoId:number;issueNodeId:string;commit:string;claim:Obj};
export type RefEvidence={repoId:number;ref:string;commit:string;claim:Obj};
export type SimulationTransport={kind:'simulation';readExact:(repoId:number,ref:string)=>Promise<RefEvidence|null>;createExact:(candidate:Candidate)=>Promise<{status:number;rateLimited?:boolean}>};
export type SimulationState={taskId:string;attempt:number;definitionSha256:string;approvalId:string;approvalValid:boolean};
export function claimRef(issueNodeId:string,attempt:number){requireThat(!!issueNodeId&&Number.isSafeInteger(attempt)&&attempt>0,'SCHEMA_INVALID','Issue Node ID and positive attempt required');return `refs/heads/gacp/claims/${Buffer.from(issueNodeId).toString('base64url')}/${attempt}`;}
export function denyRealClaim():never{throw new GacpError('APPROVAL_INVALID','Real claim and execution disabled: no accepted independently verifiable Approval path');}
export function classifyCreateFailure(status:number,rateLimited=false){
 if(rateLimited||status===429)return 'RATE_LIMITED';
 if(status===401||status===403)return 'PERMISSION_DENIED';
 if(status===400||status===422)return 'INPUT_OR_RULE_REJECTED';
 if(status===409)return 'CONFLICT_UNCONFIRMED';
 return 'RESPONSE_UNCERTAIN';
}
/** Coordination only. Simulation permission is not a trusted wire Approval. */
export async function coordinateSimulation(root:string,lock:ProcessLock,c:Candidate,state:SimulationState,api:SimulationTransport){
 c=structuredClone(c);
 lock.assertHeld();validateObject(c.claim);
 const k={repoId:c.repoId,taskId:String(c.claim.task_id),attempt:Number(c.claim.attempt)};
 requireThat(lockKey(k)===lockKey(lock.identity)&&lock.owner.execution_id===c.claim.execution_id,'CONFLICT','Lock does not own candidate');
 requireThat(api.kind==='simulation','APPROVAL_INVALID','Only simulation transport is enabled');
 requireThat(c.claim.kind==='claim'&&c.claim.project_id===`github:${c.repoId}`&&/^[a-f0-9]{40}$/.test(c.commit)&&c.claim.claim_ref===claimRef(c.issueNodeId,c.claim.attempt),'INTEGRITY_ERROR','Candidate repository/ref/commit mismatch');
 const checkState=()=>{
  requireThat(state.taskId===c.claim.task_id&&state.attempt===c.claim.attempt,'STALE_ATTEMPT','Current task attempt differs');
  requireThat(state.approvalValid&&state.definitionSha256===c.claim.definition_sha256&&state.approvalId===c.claim.approval_id,'APPROVAL_INVALID','Simulation approval revoked, expired or definition changed');
 };checkState();
 const id=objectSha256(c),prefix=join(root,objectSha256([lockKey(k),c.claim.execution_id]));
 let phase=0;
 for(let n=1;n<=3;n++){const file=`${prefix}.${n}.json`;assertSafePath(root,file);if(existsSync(file)){requireThat(n===phase+1,'INTEGRITY_ERROR','Claim journal stage gap');let record;try{record=JSON.parse(readFileSync(file,'utf8'));}catch{throw new GacpError('INTEGRITY_ERROR','Claim journal corrupt');}requireThat(record.candidate_digest===id&&record.phase===n,'INTEGRITY_ERROR','Frozen claim candidate changed');phase=n;}}
 const save=(n:number)=>{lock.assertHeld();const file=`${prefix}.${n}.json`;assertSafePath(root,file);const fd=openSync(file,'wx',0o600);try{writeFileSync(fd,JSON.stringify({format:1,phase:n,candidate_digest:id,candidate:c,execution_enabled:false}));fsyncSync(fd);}finally{closeSync(fd);}phase=n;};
 if(phase===0)save(1); // prepared; safe to resume before intent
 const inspect=(e:RefEvidence)=>{
  lock.assertHeld();
  checkState();
  validateObject(e.claim);
  requireThat(e.repoId===c.repoId&&e.ref===c.claim.claim_ref&&e.claim.claim_ref===e.ref&&e.claim.project_id===c.claim.project_id&&e.claim.task_id===c.claim.task_id&&e.claim.attempt===c.claim.attempt&&e.claim.definition_sha256===c.claim.definition_sha256&&e.claim.approval_id===c.claim.approval_id&&/^[a-f0-9]{40}$/.test(e.commit),'INTEGRITY_ERROR','Exact Ref evidence identity differs');
  const ours=e.commit===c.commit&&objectSha256(e.claim)===objectSha256(c.claim);
  if(!ours){requireThat(phase!==3&&e.claim.execution_id!==c.claim.execution_id,'INTEGRITY_ERROR','Recorded holder or same execution content changed');return {status:'HELD_BY_OTHER',executable:false,event_pending:false};}
  if(phase<2)save(2);if(phase<3)save(3);
  return {status:'SIMULATED_REF_CONFIRMED',executable:false,event_pending:true};
 };
 let remote=await api.readExact(c.repoId,c.claim.claim_ref);
 lock.assertHeld();
 checkState();
 if(remote)return inspect(remote);
 requireThat(phase!==3,'INTEGRITY_ERROR','Recorded claim Ref deleted');
 if(phase===2)return {status:'RESPONSE_UNCERTAIN',executable:false,event_pending:false};
 save(2); // durable intent BEFORE the request; never blindly recreate after uncertainty
 let response:{status:number;rateLimited?:boolean}|null=null;
 try{response=await api.createExact(c);}catch{/* only exact read can resolve uncertain success */}
 remote=await api.readExact(c.repoId,c.claim.claim_ref);
 if(remote)return inspect(remote);
 return {status:response?classifyCreateFailure(response.status,response.rateLimited):'RESPONSE_UNCERTAIN',executable:false,event_pending:false};
}
