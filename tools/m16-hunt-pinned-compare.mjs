import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const a=JSON.parse(readFileSync('control/hunt-trace.json','utf8')),b=JSON.parse(readFileSync('candidate/hunt-trace.json','utf8'));
assert.equal(a.length,3);assert.equal(b.length,3);
for(let i=0;i<a.length;i++){
 const c=a[i],d=b[i];assert.equal(c.seed,d.seed);
 assert.equal(c.initial.hash,d.initial.hash,'different initial world');
 assert.equal(c.event,d.event,'first overflow occurs at a different tick');
 if(c.event===null){assert.equal(c.final.hash,d.final.hash,'unexplained no-overflow difference');continue;}
 assert.equal(c.before.hash,d.before.hash,'difference predates first overflow');
 const gap=(c.after.meatYield-c.before.meatYield)-(c.after.meatReceived-c.before.meatReceived);
 assert.ok(gap>0);assert.ok(Math.abs((d.after.leftAtKill-d.before.leftAtKill)-gap)<1e-8,'incorrect overflow accounting');
 console.log('FIRST_HUNT_OVERFLOW '+JSON.stringify({seed:c.seed,step:c.event,before:c.before,control:c.after,candidate:d.after,gap,finalControl:c.final.fingerprint,finalCandidate:d.final.fingerprint}));
}
