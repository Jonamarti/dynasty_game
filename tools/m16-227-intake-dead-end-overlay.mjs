/** Exact-source, branch-only experiment. Never apply to production or save state.
 * Keep score, drive draws, normal thresholds and executor unchanged.
 * Only retry a final pool that contains exclusively rest/sleep with a certain
 * intake wake; require a real already-scored self-intake target. */
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const [variant]=process.argv.slice(2);
assert(['control','retry'].includes(variant));
const file='src/sim/ai/Brain.ts', traceFile='src/sim/ai/DecisionTrace.ts', wakeFile='src/sim/systems/ActionSystem.ts';
let brain=readFileSync(file,'utf8'),trace=readFileSync(traceFile,'utf8'),wake=readFileSync(wakeFile,'utf8');
function once(src,anchor,replacement){
 assert.equal(src.split(anchor).length,2,'missing or ambiguous exact anchor: '+anchor);
 return src.replace(anchor,replacement);
}
// Extract the exact existing intake wake predicates in BOTH arms.
// No behavior change in control, and no new threshold in retry.
const wakeAnchor="    if (person.needs.thirst > 45) return 'thirsty';\n    if (person.needs.hunger > 50) return 'hungry';";
wake=once(wake,wakeAnchor,"    const intakeWake = labIntakeWakeReason(person);\n    if (intakeWake) return intakeWake;");
const insert="export class ActionSystem {";
wake=once(wake,insert,"export function labIntakeWakeReason(person: Person): 'thirsty' | 'hungry' | null {\n"+wakeAnchor+"\n  return null;\n}\n\n"+insert);
brain=once(brain,"import { pressedByNeed, EARSHOT } from '../systems/ActionSystem.ts';",
 "import { pressedByNeed, EARSHOT, labIntakeWakeReason } from '../systems/ActionSystem.ts';");
const marker="    const observeDecision = (action: string | null, source: DecisionSource,";
brain=once(brain,marker,"    let labRetryReason: 'thirsty' | 'hungry' | null = null;\n    let labOriginalPool: number[] | null = null;\n"+marker);
brain=once(brain,"        person, tick: ctx.time.tick, scores, permitted: pool, final: decisionPool, allowed,",
 "        person, tick: ctx.time.tick, scores, permitted: pool, final: decisionPool, allowed,\n        labRetryReason, labOriginalPool,");
trace=once(trace,"  preferredDrive: CommitmentDrive | null;\n  chosen: string | null; chosenRow: ScoredAction | undefined; source: DecisionSource;",
 "  preferredDrive: CommitmentDrive | null;\n  labRetryReason: 'thirsty' | 'hungry' | null; labOriginalPool: number[] | null;\n  chosen: string | null; chosenRow: ScoredAction | undefined; source: DecisionSource;");
trace=once(trace,"  chosen: string | null; chosenRowIndex: number | null; source: DecisionSource;",
 "  chosen: string | null; chosenRowIndex: number | null; source: DecisionSource;\n  labRetryReason: 'thirsty' | 'hungry' | null; labOriginalPool: number[] | null;");
trace=once(trace,"      preferredDrive: input.preferredDrive, chosen: input.chosen,",
 "      preferredDrive: input.preferredDrive, chosen: input.chosen,\n      labRetryReason: input.labRetryReason, labOriginalPool: input.labOriginalPool,");
if(variant==='retry'){
 const anchor="    // A route has already paid its travel cost. Keep it while its action is";
 brain=once(brain,anchor,`    // LAB #227: a dead-end rest-only final pool is not an executable plan.
    // Retry a pertinent DIRECT intake row from the original permitted pool.
    // Never override care, danger, orders, minors, player, routes or another
    // valid final-pool action. No shelter/home/food-search policy here.
    if (!allowed && !person.isPlayer && !person.isChild && person.order === null &&
        person.action === 'idle' && decisionPool.length > 0 &&
        decisionPool.every(row => row.id === 'sleep' || row.id === 'rest') &&
        !pool.some(row => protectedNeedAction(row.id, found, person)) &&
        assailantOf(person, id => ctx.peopleById.get(id), ctx.time.tick) === null) {
      const wake = labIntakeWakeReason(person);
      if (wake !== null) {
        const drive = wake === 'thirsty' ? 'thirst' : 'hunger';
        const answers = pool.filter(row => row.score > 0 && (
          (row.id === 'eat' && found.foodToEat !== null &&
            person.inventory.count(found.foodToEat) > 0 &&
            actionAnswersDrive(drive, row.id, found, ctx, person)) ||
          (wake === 'thirsty' && row.id === 'drink' && found.water !== null &&
            ctx.world.sameRegion(person.x, person.y, found.water.x, found.water.y))
        ));
        if (answers.length) {
          if (trace) {
            labRetryReason = wake;
            labOriginalPool = decisionPool.map(row => scores.indexOf(row));
          }
          decisionPool = answers;
          preferredDrive = drive;
        }
      }
    }
`+anchor);
}
writeFileSync(file,brain);writeFileSync(traceFile,trace);writeFileSync(wakeFile,wake);
