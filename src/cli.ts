#!/usr/bin/env node
import { DRAFT_REVISION } from './parse.js';
const args=process.argv.slice(2),version='0.1.0';
const command=args[0];
if(command==='--version'||command==='version')console.log(version);
else if(command==='doctor') { const supported=process.versions.node.startsWith('26.');const out={package_version:version,protocol:'gacp/v1',schema_version:'1.0.0',spec_revision:DRAFT_REVISION,node:process.version,node_supported:supported,platform:process.platform,execution_enabled:false};console.log(args.includes('--json')?JSON.stringify(out):Object.entries(out).map(([k,v])=>`${k}: ${v}`).join('\n'));if(!supported)process.exitCode=1; }
else { console.error('Usage: gacp --version | doctor [--json]');process.exitCode=2; }
