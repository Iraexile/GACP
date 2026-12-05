#!/usr/bin/env node
// Descriptive statistics over reviewed local JSONL results; does not contact GitHub.
import {readFileSync} from 'node:fs';
const file=process.argv[2];if(!file)throw Error('Usage: node scripts/race-summarize.mjs RESULTS.jsonl');
const rows=readFileSync(file,'utf8').trim().split('\n').filter(Boolean).map(JSON.parse);
const percentile=(values,p)=>{if(!values.length)return null;const a=[...values].sort((x,y)=>x-y);return a[Math.ceil(p*a.length)-1];};
const lat=rows.flatMap(r=>(r.responses??[]).map(x=>x.request_ms).filter(Number.isFinite));
let unique=0,zero=0,wrongSuccess=0,wrongFailure=0,overwrites=0;
for(const r of rows){const owners=(r.responses??[]).filter(x=>x.parent_owns_ref);if(owners.length===1)unique++;else zero++;for(const x of r.responses??[]){if(x.status===201&&!x.parent_owns_ref)wrongSuccess++;if(x.status&&x.status!==201&&x.parent_owns_ref)wrongFailure++;}if(r.final_ref?.sha&&!r.candidates?.some(c=>c.commit===r.final_ref.sha))overwrites++;}
console.log(JSON.stringify({rounds:rows.length,unique_winner_rounds:unique,no_winner_rounds:zero,wrong_success:wrongSuccess,wrong_failure:wrongFailure,unknown_ref_target:overwrites,request_latency_ms:{p50:percentile(lat,.5),p95:percentile(lat,.95),p99:percentile(lat,.99)},cross_process_send_delta_ms:{status:'NOT_VALIDATED',reason:'Clock origin and comparability across independent processes were not calibrated'},note:'Descriptive order statistics; small-sample P99 has no inferential meaning. No execution outcomes measured.'},null,2));
