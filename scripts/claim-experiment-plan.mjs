#!/usr/bin/env node
// Preparation driver only. It has no network transport, token or execution entry point.
import {writeFileSync} from 'node:fs';
const args=process.argv.slice(2),get=n=>args[args.indexOf(n)+1];
if(args.includes('--execute'))throw new Error('Remote experiments disabled pending separate repository/namespace/count/write authorization');
const repoId=Number(get('--repo-id')),prefix=get('--ref-prefix'),output=get('--out');
if(!args.includes('--repo-id')||!Number.isSafeInteger(repoId)||repoId<1||!args.includes('--ref-prefix')||!/^refs\/heads\/gacp\/claims\/[A-Za-z0-9_-]+\/$/.test(prefix??'')||!args.includes('--out'))throw new Error('Usage: --repo-id ID --ref-prefix refs/heads/gacp/claims/ISSUEKEY/ --out PLAN.json');
const plan={format:1,repo_id:repoId,ref_prefix:prefix,remote_enabled:false,execution_enabled:false,authorization_required:['target repository ID and visibility','exact refs and synthetic candidate commits','per-case write counts','separate destructive cases and cleanup'],cases:Array.from({length:13},(_,n)=>({id:`C${String(n+1).padStart(2,'0')}`,status:'NOT_RUN',rounds:n===0?50:1,clients:n===0?2:1,barrier:n===0?'release two independent child processes together':null})),c01_budget:{fresh_refs:50,create_ref_attempts:100,delete_ref_attempts:0},notes:'Other cases require individually approved request budgets before activation. No automatic cleanup.'};
writeFileSync(output,JSON.stringify(plan,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify({prepared:true,remote_writes:0,execution_enabled:false}));
