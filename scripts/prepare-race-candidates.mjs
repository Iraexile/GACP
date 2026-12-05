#!/usr/bin/env node
// Local-only synthetic Git objects. No remote, token, or push operation.
import {mkdirSync,writeFileSync,existsSync,readFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const args=process.argv.slice(2),arg=k=>args[args.indexOf(k)+1];
const root=arg('--out'),source=execFileSync('git',['rev-parse','HEAD'],{cwd:fileURLToPath(new URL('..',import.meta.url)),encoding:'utf8'}).trim(),repoId=Number(arg('--repo-id')),repository=arg('--repository');
if(!root||existsSync(root)||!Number.isSafeInteger(repoId)||repoId<1||!/^[-\w.]+\/[-\w.]+$/.test(repository??''))throw Error('Usage: --out NEW_LOCAL_DIRECTORY --repository OWNER/REPO --repo-id NUMBER');
const base=resolve(root),runId=`r${randomBytes(8).toString('hex')}`,prefix=`refs/heads/gacp/experiments/concurrency/${runId}/`,branch=`gacp/experiments/concurrency/${runId}/candidates`;
mkdirSync(base,{recursive:true});const repo=join(base,'candidate-repo');mkdirSync(repo);
const git=(...argv)=>execFileSync('git',argv,{cwd:repo,encoding:'utf8',env:{...process.env,GIT_AUTHOR_NAME:'GACP Test',GIT_AUTHOR_EMAIL:'gacp-test@users.noreply.github.com',GIT_COMMITTER_NAME:'GACP Test',GIT_COMMITTER_EMAIL:'gacp-test@users.noreply.github.com',GIT_AUTHOR_DATE:'2026-12-05T00:00:00Z',GIT_COMMITTER_DATE:'2026-12-05T00:00:00Z'}}).trim();
git('init','-b',branch);git('config','commit.gpgsign','false');
const sha256=b=>createHash('sha256').update(b).digest('hex');
const rounds=Array.from({length:52},(_,i)=>{const id=`r${String(i+1).padStart(2,'0')}`,ref=prefix+id;return {id,ref,candidates:['a','b'].map(side=>{const execution_id=`urn:uuid:${randomUUID()}`,blob_path=`${id}-${side}.json`,bytes=Buffer.from(JSON.stringify({repo_id:repoId,run_id:runId,round_id:id,ref,execution_id}),'utf8');return {execution_id,blob_path,blob_sha256:sha256(bytes),bytes};})};});
for(const [index,side] of ['a','b'].entries()){
 for(const r of rounds){const c=r.candidates[index];writeFileSync(join(repo,c.blob_path),c.bytes,{flag:'wx'});}
 git('add','.');git('-c','commit.gpgsign=false','commit','-m',`Synthetic concurrency candidates ${side.toUpperCase()}`);
 const commit=git('rev-parse','HEAD');for(const r of rounds)r.candidates[index].commit=commit;
}
for(const r of rounds)for(const c of r.candidates){const actual=execFileSync('git',['show',`${c.commit}:${c.blob_path}`],{cwd:repo});if(sha256(actual)!==c.blob_sha256)throw Error('Local candidate Git blob mismatch');delete c.bytes;}
const plan=(case_id,selected,extra={})=>({format:1,case_id,source_sha:source,repository,repo_id:repoId,run_id:runId,rounds:selected,...extra});
const plans={C01:plan('C01',rounds.slice(0,50)),C02:plan('C02',[rounds[0]]),C03:plan('C03',[rounds[50]],{drop_response_round:rounds[50].id}),C04:plan('C04',[rounds[51]],{fail_before_send_round:rounds[51].id})};
const hashes={};for(const [id,value] of Object.entries(plans)){const bytes=Buffer.from(JSON.stringify(value,null,2)+'\n');const path=join(base,`${id}.plan.json`);writeFileSync(path,bytes,{flag:'wx'});hashes[id]=sha256(readFileSync(path));}
const manifest={format:1,source_sha:source,repository,repo_id:repoId,run_id:runId,preparation_branch:branch,candidate_commits:rounds[0].candidates.map(c=>c.commit),plans:hashes,upload_authorized:false,remote_writes:0,object_count:104,ref_count:52};
writeFileSync(join(base,'MANIFEST.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({prepared:true,remote_writes:0,...manifest}));
