/** Apply only diagnostic hooks in disposable checkout. All anchors must be unique. */
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
function patch(path,changes){
  let s=readFileSync(path,'utf8');
  for(const [a,b] of changes){
    assert.equal(s.split(a).length,2,path+': missing or ambiguous '+a.slice(0,100));
    s=s.replace(a,b);
  }
  writeFileSync(path,s);
}
patch('src/sim/social/Fear.ts',[
  ["export function sightIntruders(", "import {sightBelongingActive, recordSightOpportunity} from '../core/M16SightBelongingAudit.ts';\n\nexport function sightIntruders("],
  ["  sightFor?: (looker: Person) => number\n): void {","  sightFor?: (looker: Person) => number,\n  nominalSight?: (looker: Person) => number\n): void {"],
  ["    for (const other of peopleHash.queryRadius(looker.x, looker.y, sightFor ? sightFor(looker) : sightRadius, scratch)) {",
   "    const effective = sightFor ? sightFor(looker) : sightRadius;\n    if (sightFor && nominalSight && telemetry.isEnabled() && sightBelongingActive()) {\n      recordSightOpportunity(looker, peopleHash, home, radius, sightRadius, nominalSight(looker), effective, outcastBandId);\n    }\n    for (const other of peopleHash.queryRadius(looker.x, looker.y, effective, scratch)) {"],
]);
patch('src/sim/core/Simulation.ts',[
  ["      this.time.tick, this.sightings, outcast, this.sightingScratch, this.dogSight());",
   "      this.time.tick, this.sightings, outcast, this.sightingScratch, this.dogSight(),\n      person => this.config.sightRadius + this.world.sightBonusAt(person.x, person.y));"],
]);
patch('src/sim/ai/Brain.ts',[
  ["export class Brain {","import {sightBelongingActive, recordBelongingDecision, type BelongingDecision} from '../core/M16SightBelongingAudit.ts';\n\nexport class Brain {"],
  ["    const recordDecision = (action: string | null): string | null => {\n      if (answeringAssailant) recordUnderAttackDecision(action);",
   "    let belongingAudit: BelongingDecision | undefined;\n    const recordDecision = (action: string | null): string | null => {\n      if (belongingAudit) recordBelongingDecision(belongingAudit, scores, pool, decisionPool, action);\n      if (answeringAssailant) recordUnderAttackDecision(action);"],
  ["    const { scores, found } = this.score(person, ctx);",
   "    const { scores, found } = this.score(person, ctx,\n      sightBelongingActive() && !person.isChild && !person.isPlayer ? sample => { belongingAudit = sample; } : undefined);"],
  ["  score(person: Person, ctx: BrainContext): { scores: ScoredAction[]; found: FoundTargets } {",
   "  score(person: Person, ctx: BrainContext, observeBelonging?: (sample: BelongingDecision) => void): { scores: ScoredAction[]; found: FoundTargets } {"],
  ["    const loneliness = Math.max(drive.company, belongingNeed(person));",
   "    const loneliness = Math.max(drive.company, belongingNeed(person));\n    let rawTalk = false;\n    let moodContribution = 0;"],
  ["            seatedOnBench(companion, ctx.buildingsById) ? belongingNeed(person) * 0.08 : 0));\n\n        if (moduleEnabled('directedGossip'",
   "            seatedOnBench(companion, ctx.buildingsById) ? belongingNeed(person) * 0.08 : 0));\n        if (observeBelonging) {\n          rawTalk = scores.some(row => row.id === 'talk');\n          // Local marginal contribution to raw talk score only, holding companion and other motives fixed.\n          moodContribution = (loneliness - drive.company) * 1.8 * worth * (1 + regard * 0.5) *\n            this.proximityBonus(person, companion, ctx.sightRadius) +\n            (person.householdId !== null && person.householdId === companion.householdId &&\n              seatedOnBench(companion, ctx.buildingsById) ? belongingNeed(person) * 0.08 : 0);\n        }\n\n        if (moduleEnabled('directedGossip'"],
  ["    scores.sort((a, b) => b.score - a.score);\n    lastScores.set(person.id, scores.slice(0, 6));",
   "    if (observeBelonging) observeBelonging({mood:person.mood.belonging, company:drive.company,\n      belonging:belongingNeed(person), neighbours:neighbours.length, socialReady, companion:companion !== null,\n      rawTalk, moodContribution, needsBlocked:pressedByNeed(person, ctx.needs.workLimits), underAttack:setUpon !== null});\n    scores.sort((a, b) => b.score - a.score);\n    lastScores.set(person.id, scores.slice(0, 6));"],
]);
