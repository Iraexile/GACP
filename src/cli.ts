#!/usr/bin/env node
import {readFileSync} from 'node:fs';
import {DRAFT_REVISION} from './parse.js';
import {GithubRead} from './github-read.js';
import {GithubWrite} from './github-write.js';
import {resolveWorkspace} from './workspace.js';
import {initFullPreview,initFullApply,reviewAnchors} from './init-full.js';
import {readSnapshot,navigate,navigateFixed} from './readonly.js';
import {createTaskDraft,previewTask,publishTask} from './publish.js';
import {GacpError} from './errors.js';
import {denyRealClaim,coordinateSimulation} from './claim-coordination.js';
import {acquireProcessLock} from './process-lock.js';
import {FileSimulationTransport} from './claim-simulation.js';
import {verifyBootstrap,recoverFromUrl,parseProjectUrl} from './bootstrap.js';
import {findOrdinaryArtifacts} from './ordinary-artifact.js';

const args=process.argv.slice(2);
const command=args[0];
const version='0.1.0';
const option=(name:string)=>{const i=args.indexOf(name);return i<0?undefined:args[i+1];};
const json=args.includes('--json');
const output=(x:unknown)=>console.log(json?JSON.stringify(x):JSON.stringify(x,null,2));

async function main(){
  if(command==='claim')denyRealClaim();
  if(command==='claim-prototype'){
    if(!args.includes('--simulation'))denyRealClaim();
    const root=option('--local-state'),candidate=option('--file'),stateFile=option('--state');
    if(!root||!candidate||!stateFile)throw new GacpError('SCHEMA_INVALID','claim-prototype --simulation --local-state DIR --file CANDIDATE.json --state SIMULATION_STATE.json required');
    const c=JSON.parse(readFileSync(candidate,'utf8')),state=JSON.parse(readFileSync(stateFile,'utf8'));
    const lock=acquireProcessLock(root,{repoId:c.repoId,taskId:c.claim.task_id,attempt:c.claim.attempt},c.claim.execution_id);
    try{output({...await coordinateSimulation(root,lock,c,state,new FileSimulationTransport(root)),evidence:'local_simulation_only',remote_writes:0});}finally{lock.release();}
    return;
  }
  if(command==='--version'||command==='version'){console.log(version);return;}
  const api=new GithubRead();
  const supported=process.versions.node.startsWith('26.');
  if(command==='bootstrap'||command==='doctor'&&option('--repo')){const url=option('--repo');if(!url)throw new GacpError('SCHEMA_INVALID','bootstrap/doctor requires --repo URL');const check=await verifyBootstrap(url,api);output(check);if(check.status!=='verified')process.exitCode=3;return;}
  if(command==='recover'){
    const url=option('--repo')??args[1];if(!url)throw new GacpError('SCHEMA_INVALID','recover requires --repo URL');const recovered=await recoverFromUrl(url,api),{owner,repo}=parseProjectUrl(url);
    const tasks=[];let partial=recovered.partial;
    for(const task of recovered.tasks){if(!task.task_id||!task.definition_sha256){tasks.push({...task,ordinary_artifacts:{items:[],partial:true,errors:['TASK_UNVERIFIED']}});partial=true;continue;}try{const artifacts=await findOrdinaryArtifacts(api,{owner,repo,repoId:recovered.bootstrap.repo_id!,taskId:task.task_id,definitionSha256:task.definition_sha256,expectedAuthorId:task.author_id},task.issue_number);partial ||= artifacts.partial;tasks.push({...task,ordinary_artifacts:artifacts});}catch(e){partial=true;tasks.push({...task,ordinary_artifacts:{items:[],partial:true,errors:[(e as Error).message],executable:false}});}}
    output({...recovered,tasks,partial,executable:false});if(partial)process.exitCode=3;return;
  }
  if(command==='doctor'){
    let auth:unknown;
    try{auth=await api.auth();}catch(e){auth={mode:'unavailable',error:(e as Error).message};}
    output({package_version:version,protocol:'gacp/v1',schema_version:'1.0.0',spec_revision:DRAFT_REVISION,node:process.version,node_supported:supported,platform:process.platform,execution_enabled:false,auth});
    if(!supported)process.exitCode=1;
    return;
  }
  if(!['status','tasks','sync','init','review-anchors','find','publish-task'].includes(command??'')){
    console.error('Usage: gacp --version | doctor [--repo URL] | bootstrap --repo URL | recover --repo URL | status | tasks | sync | init [--dry-run|--apply] | review-anchors --policy-commit SHA --context-commit SHA --confirm-repo-id ID | find QUERY [--local] | publish-task --new-draft --title T --description D --acceptance A | publish-task --file TASK.json [--publish --confirm-repo-id ID --confirm-definition-hash SHA]');
    process.exitCode=2;return;
  }
  const w=await resolveWorkspace(option('--cwd')??process.cwd(),option('--remote'),api,{persistBinding:!(command==='init'&&!args.includes('--apply'))});
  if(command==='init'){
    if(args.includes('--apply')){const path=option('--plan');if(!path)throw new GacpError('SCHEMA_INVALID','init --apply requires --plan FILE from a reviewed dry-run');output(initFullApply(w,JSON.parse(readFileSync(path,'utf8'))));}
    else {const identity=await api.auth();const info=await api.repo(w.owner,w.repo);const actor=option('--actor')??(identity.verified?`github:user:${identity.id}`:'');output(initFullPreview(w,{actor,defaultBranch:info.default_branch,policyCommit:option('--policy-commit')}));}
    return;
  }
  if(command==='review-anchors'){
    const policyCommit=option('--policy-commit')??'',contextCommit=option('--context-commit')??'';
    const repoId=Number(option('--confirm-repo-id'));
    output(await reviewAnchors(w,api,policyCommit,contextCommit,repoId));
    return;
  }
  if(command==='find'){
    const query=args[1];if(!query||query.startsWith('--'))throw new GacpError('SCHEMA_INVALID','find requires a query');
    output(args.includes('--local')?await navigate(w,query,Number(option('--limit')??20)):await navigateFixed(w,query,Number(option('--limit')??20),Number(option('--offset')??0)));
    return;
  }
  if(command==='publish-task'){
    if(args.includes('--new-draft')){
      const identity=await api.auth();
      const actor=option('--actor')??(identity.verified?`github:user:${identity.id}`:'');
      output(createTaskDraft(w,{actor,title:option('--title')??'',description:option('--description')??'',acceptance:args.flatMap((x,i)=>x==='--acceptance'&&args[i+1]?[args[i+1]!]:[]),relatedFiles:args.flatMap((x,i)=>x==='--related-file'&&args[i+1]?[args[i+1]!]:[]),priority:(option('--priority')??'P2') as 'P2'}));
      return;
    }
    const path=option('--file');if(!path)throw new GacpError('SCHEMA_INVALID','publish-task requires --file');
    const input=readFileSync(path,'utf8');
    if(!args.includes('--publish')){output(previewTask(w,input));return;}
    const repoId=Number(option('--confirm-repo-id'));
    const definitionSha256=option('--confirm-definition-hash')??'';
    if(!Number.isSafeInteger(repoId)||!/^[0-9a-f]{64}$/.test(definitionSha256))throw new GacpError('APPROVAL_INVALID','Explicit repository ID and definition hash confirmation required');
    output(await publishTask(w,input,new GithubWrite(),{repoId,definitionSha256}));
    return;
  }
  const s=await readSnapshot(w,api);
  output(command==='tasks'?{...s,issues:s.issues.filter(i=>i.task_marker)}:s);
  if(s.partial||s.stale)process.exitCode=3;
}

main().catch(e=>{console.error(JSON.stringify({error:(e as Error).message,code:(e as {code?:string}).code??'ERROR',execution_enabled:false}));process.exitCode=1;});
