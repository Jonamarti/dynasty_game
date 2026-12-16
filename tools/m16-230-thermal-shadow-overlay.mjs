/** Temporary read-only extension of the #229 exact-source overlay. */
import './m16-229-shadow-overlay.mjs';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const path='src/sim/systems/NeedsSystem.ts';
let s=readFileSync(path,'utf8');
const patches=[
 ["import { boatTileFor } from '../core/Raft.ts';","import { boatTileFor } from '../core/Raft.ts';\nimport { torchInHand } from '../core/Torch.ts';"],
 ['      // M15 phase 14c: a person learns a garment\'s warmth from its marginal',
  '      if (telemetry.isEnabled()) telemetry.count("lab229:" + JSON.stringify({kind:"thermal",tick:time.tick,actor:person.id,temperature:time.temperature,coldRate:cfg.coldRate,coldBefore,coldAfter:person.needs.cold,carried,buildingShelter,hearth,torch:torchInHand(person)?0.2:0,wet:person.wet>0,swimming,hungerFactor}));\n      // M15 phase 14c: a person learns a garment\'s warmth from its marginal']
];
for(const [needle,replacement] of patches){assert.equal(s.split(needle).length,2,'thermal source anchor');s=s.replace(needle,replacement);}
writeFileSync(path,s);
