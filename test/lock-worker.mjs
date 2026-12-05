import {acquireProcessLock} from '../dist/process-lock.js';
process.send({ready:true});
let held;
process.on('message',m=>{if(m.go){try{held=acquireProcessLock(m.root,m.key,m.execution);process.send({won:true,owner:held.owner});}catch(e){process.send({won:false,code:e.code});}}else if(m.release){held?.release();process.exit(0);}});
