#!/usr/bin/env node
// Descriptive statistics over reviewed local JSONL results; does not contact GitHub.
import {readFileSync} from 'node:fs';
const file=process.argv[2];if(!file)throw Error('Usage: node scripts/race-summarize.mjs RESULTS.jsonl');
const rows=readFileSync(file,'utf8').trim().split('\n').filter(Boolean).map(JSON.parse);
const percentile=(values,p)=>{if(!values.length)return null;const a=[...values].sort((x,y)=>x-y);return a[Math.ceil(p*a.length)-1];};
const lat=rows.flatMap(r=>(r.responses??[]).map(x=>x.request_ms).filter(Number.isFinite));
let unique=0,zero=0,wrongSuccess=0,wrongFailure=0,overwrites=0;
for(const r of rows){const owners=(r.responses??[]).filter(x=>x.owns_ref);if(owners.length===1)unique++;else zero++;for(const x of r.responses??[]){if(x.status===201&&!x.owns_ref)wrongSuccess++;if(x.status&&x.status!==201&&x.owns_ref)wrongFailure++;}if(r.final_ref?.sha&&!r.candidates?.some(c=>c.commit===r.final_ref.sha))overwrites++;}
const deltas=rows.map(r=>{const ns=(r.responses??[]).map(x=>x.send_monotonic_ns).filter(Boolean).map(BigInt);return ns.length===2?Number((ns[0]>ns[1]?ns[0]-ns[1]:ns[1]-ns[0]))/1e6:null;}).filter(Number.isFinite);
console.log(JSON.stringify({rounds:rows.length,unique_winner_rounds:unique,no_winner_rounds:zero,wrong_success:wrongSuccess,wrong_failure:wrongFailure,unknown_ref_target:overwrites,request_latency_ms:{p50:percentile(lat,.5),p95:percentile(lat,.95),p99:percentile(lat,.99)},send_delta_ms:{p50:percentile(deltas,.5),p95:percentile(deltas,.95),p99:percentile(deltas,.99)},note:'Descriptive order statistics; small-sample P99 has no inferential meaning. No execution outcomes measured.'},null,2));
