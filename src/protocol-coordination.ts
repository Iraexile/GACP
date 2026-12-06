import {openSync,writeFileSync,fsyncSync,closeSync,readFileSync,readdirSync} from 'node:fs';
import {join,basename} from 'node:path';
import {validateObject} from './parse.js';
import {definitionHash,objectSha256} from './hash.js';
import {replayTask,type ReplayEvidence} from './state.js';
import {acquireProcessLock,lockKey} from './process-lock.js';
import {coordinateSimulation,claimRef,type Candidate,type RefEvidence,type SimulationTransport} from './claim-coordination.js';
import {assertSafePath} from './safe-file.js';
import {requireThat,GacpError} from './errors.js';

type Obj=Record<string,unknown>;
/** Only a controllable local transport is accepted while trusted wire Approval is unavailable. */
export type CoordinationTransport={kind:'local-fixture';readExact:(repoId:number,ref:string)=>Promise<RefEvidence|null>;createExact:(candidate:Candidate)=>Promise<{status:number;rateLimited?:boolean}>};
export type ProtocolCoordinationInput={task:Obj;archive:Obj;approval:Obj;events:unknown[];eventEvidence:ReplayEvidence;candidate:Candidate;lockRoot:string;journalRoot:string;transport:CoordinationTransport};

export async function coordinateProtocolFixture(input:ProtocolCoordinationInput){
 const {task,archive,approval,candidate:c,transport}=input;
 for(const object of [task,archive,approval,c.claim])validateObject(object);
 requireThat(transport.kind==='local-fixture','APPROVAL_INVALID','Real claim transport is closed');
 const hash=definitionHash(archive);
 requireThat(hash===archive.definition_sha256&&hash===task.definition_sha256&&definitionHash(task)===hash,'INTEGRITY_ERROR','Fixed task archive differs');
 requireThat(Number.isSafeInteger(c.repoId)&&task.project_id===`github:${c.repoId}`&&archive.project_id===task.project_id&&archive.id===task.id&&task.issue_node_id===c.issueNodeId,'INTEGRITY_ERROR','Repository, task or Issue identity mismatch');
 requireThat(approval.project_id===task.project_id&&approval.task_id===task.id&&approval.definition_sha256===hash,'APPROVAL_INVALID','Approval task definition mismatch');
 requireThat(c.claim.kind==='claim'&&c.claim.project_id===task.project_id&&c.claim.task_id===task.id&&c.claim.definition_sha256===hash&&c.claim.approval_id===approval.id&&c.claim.attempt===approval.attempt&&c.claim.claim_ref===claimRef(c.issueNodeId,Number(c.claim.attempt)),'INTEGRITY_ERROR','Claim identity mismatch');
 const replay=replayTask(input.events,input.eventEvidence);
 requireThat(!replay.conflict&&replay.errors.length===0&&replay.state==='ready','APPROVAL_INVALID','Task history is not safely ready');
 requireThat(replay.project_id===task.project_id&&replay.task_id===task.id&&replay.definition_sha256===hash&&replay.attempt===approval.attempt&&replay.approval_id===approval.id&&replay.approval_sha256===objectSha256(approval),'STALE_ATTEMPT','Effective approval or attempt differs');
 const identity={repoId:c.repoId,taskId:String(task.id),attempt:Number(approval.attempt)};
 const lock=acquireProcessLock(input.lockRoot,identity,String(c.claim.execution_id));
 const prefix=join(input.journalRoot,`requests-${objectSha256([lockKey(identity),c.claim.execution_id])}`);
 const frozen=objectSha256(c);
 let sequence=0,reads=0,creates=0;
 try{
  const files=readdirSync(input.journalRoot).filter(name=>name.startsWith(`${basename(prefix)}.`)&&name.endsWith('.json')).sort();
  for(const name of files){sequence++;requireThat(name===`${basename(prefix)}.${String(sequence).padStart(6,'0')}.json`,'INTEGRITY_ERROR','Request-attempt Journal stage gap');const file=assertSafePath(input.journalRoot,join(input.journalRoot,name));let x:Record<string,unknown>;try{x=JSON.parse(readFileSync(file,'utf8')) as Record<string,unknown>;}catch{throw new GacpError('INTEGRITY_ERROR','Request-attempt Journal corrupt');}requireThat(x.sequence===sequence&&x.candidate_digest===frozen&&['GET','POST'].includes(String(x.method)),'INTEGRITY_ERROR','Request-attempt Journal identity or sequence differs');if(x.method==='GET')reads++;else creates++;}
  const before=(method:'GET'|'POST')=>{lock.assertHeld();const file=assertSafePath(input.journalRoot,`${prefix}.${String(sequence+1).padStart(6,'0')}.json`);const record={format:1,sequence:sequence+1,method,repo_id:c.repoId,task_id:task.id,attempt:approval.attempt,ref:c.claim.claim_ref,execution_id:c.claim.execution_id,candidate_digest:frozen,recorded_at:new Date().toISOString(),executable:false};const fd=openSync(file,'wx',0o600);try{writeFileSync(fd,JSON.stringify(record));fsyncSync(fd);}finally{closeSync(fd);}sequence++;if(method==='GET')reads++;else creates++;};
  const api:SimulationTransport={kind:'simulation',readExact:async(repoId,ref)=>{before('GET');return transport.readExact(repoId,ref);},createExact:async candidate=>{before('POST');return transport.createExact(candidate);}};
  const state={taskId:String(task.id),attempt:Number(approval.attempt),definitionSha256:hash,approvalId:String(approval.id),approvalValid:true};
  const result=await coordinateSimulation(input.journalRoot,lock,c,state,api);
  return {...result,request_attempts:{get:reads,post:creates},executable:false,source:'local-fixture' as const};
 }finally{lock.release();}
}
