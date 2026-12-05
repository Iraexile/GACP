import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {fork} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

test('C03 observer durably records actual HTTP 201 while worker recovery view stays masked',async()=>{
 const root=mkdtempSync(join(tmpdir(),'gacp-observer-')),ref='refs/heads/gacp/experiments/concurrency/test-run/r51',sha='a'.repeat(40),journal=join(root,'intent.jsonl');
 let posts=0;
 const server=createServer((req,res)=>{res.setHeader('Content-Type','application/json');res.setHeader('x-github-request-id','LOCAL-201');if(req.method==='POST'){posts++;res.writeHead(201);res.end(JSON.stringify({ref,object:{type:'commit',sha}}));return;}res.writeHead(200);res.end(JSON.stringify({ref,object:{type:'commit',sha}}));});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const worker=fork(new URL('../scripts/race-worker.mjs',import.meta.url),[`http://127.0.0.1:${server.address().port}`,'test','repo',ref,sha,'execution-A',journal],{stdio:['ignore','ignore','ignore','ipc'],env:{...process.env,GITHUB_TOKEN:'',GH_TOKEN:''}});
 try{
  const ready=new Promise(resolve=>worker.once('message',resolve));assert.equal((await ready).kind,'ready');
  const result=new Promise(resolve=>worker.once('message',resolve));worker.send({kind:'go',dropResponse:true,failBeforeSend:false});
  const message=await result;
  assert.equal(message.kind,'result');assert.equal(message.result.status,null);assert.equal(message.result.request_id,null);assert.equal(message.result.error,'INJECTED_RESPONSE_LOSS');assert.equal(message.result.worker_judgment,'OWNED');
  const observed=JSON.parse(readFileSync(`${journal}.observer.json`,'utf8'));
  assert.equal(observed.status,201);assert.equal(observed.request_id,'LOCAL-201');assert.equal(observed.sha,sha);
  assert.equal(posts,1);
 }finally{worker.kill();await new Promise(resolve=>server.close(resolve));rmSync(root,{recursive:true,force:true});}
});
