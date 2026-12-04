/** Read-only mechanism diagnostic, loaded only in disposable replay. */
import type {Person} from '../entities/Person.ts';
import type {SpatialHash} from './SpatialHash.ts';
import type {Territory} from '../social/Fear.ts';
const hillZero=()=>({lookers:0,positiveBonus:0,effectiveBeyondBare:0,nominalAnnulusPairs:0,
  nominalAnnulusHidden:0,actualSeen:0,actualBeyondBare:0,addedByHeightAtCurrentMultiplier:0,
  beyondBareWithoutHeight:0,seenWithRadiusReduction:0,nominalAnnulusEligibleLookers:0});
const moodZero=()=>({decisions:0,noNeighbours:0,cooldown:0,noFreshCompanion:0,companion:0,
  belongingPositive:0,companyMasksBelonging:0,belongingAboveCompany:0,positiveRawContribution:0,
  contributionSum:0,rawOffered:0,finalOffered:0,allowedOffered:0,decisionOffered:0,
  chosenTalk:0,rawFilteredByNeeds:0,rawFilteredUnderAttack:0,otherChosen:0,otherHigherScore:0,
  positiveContributionOffered:0,positiveContributionChosen:0});
export interface BelongingDecision {
  mood:number;company:number;belonging:number;neighbours:number;socialReady:boolean;
  companion:boolean;rawTalk:boolean;moodContribution:number;needsBlocked:boolean;underAttack:boolean;
}
type Score={id:string;score:number};
type MoodRow=ReturnType<typeof moodZero>;
let active:{hill:ReturnType<typeof hillZero>;mood:{all:MoodRow;negative:MoodRow;nonnegative:MoodRow;low:MoodRow}}|null=null;
export const sightBelongingActive=()=>active!==null;
export function beginSightBelongingAudit(){
  if(active)throw Error('nested audit');
  active={hill:hillZero(),mood:{all:moodZero(),negative:moodZero(),nonnegative:moodZero(),low:moodZero()}};
}
export function endSightBelongingAudit(){
  if(!active)throw Error('missing audit');
  const result=active;active=null;return result;
}
export function recordSightOpportunity(looker:Person,hash:SpatialHash<Person>,home:Territory,
  territoryRadius:number,bare:number,nominal:number,effective:number,outcast:number|undefined){
  if(!active)return;
  const r=active.hill;
  r.lookers++;
  if(nominal>bare)r.positiveBonus++;
  if(effective>bare)r.effectiveBeyondBare++;
  // Counterfactual holds the current combined light/dog multiplier fixed.
  // This is a geometric opportunity count, not a second decision or a second call to dogSight.
  const flat=nominal>0 ? effective*bare/nominal : effective;
  let annulus=false;
  for(const other of hash.queryRadius(looker.x,looker.y,Math.max(bare,nominal,effective))){
    if(!other.alive||other.bandId===looker.bandId||other.bandId===outcast)continue;
    const hx=other.x-home.homeX,hy=other.y-home.homeY;
    if(hx*hx+hy*hy>territoryRadius*territoryRadius)continue;
    const x=other.x-looker.x,y=other.y-looker.y,d2=x*x+y*y,d=Math.hypot(x,y);
    const visible=d2<=effective*effective;
    if(d>bare&&d2<=nominal*nominal){
      annulus=true;r.nominalAnnulusPairs++;
      if(!visible)r.nominalAnnulusHidden++;
    }
    if(!visible)continue;
    r.actualSeen++;
    if(d>bare)r.actualBeyondBare++;
    if(d2>flat*flat)r.addedByHeightAtCurrentMultiplier++;
    else if(d>bare)r.beyondBareWithoutHeight++;
    if(effective<nominal)r.seenWithRadiusReduction++;
  }
  if(annulus)r.nominalAnnulusEligibleLookers++;
}
export function recordBelongingDecision(s:BelongingDecision,scores:readonly Score[],allowed:readonly Score[],
  pool:readonly Score[],chosen:string|null){
  if(!active)return;
  const final=scores.some(row=>row.id==='talk');
  const allowedTalk=allowed.some(row=>row.id==='talk');
  const talk=pool.find(row=>row.id==='talk');
  const selected=pool.find(row=>row.id===chosen);
  const rows=[active.mood.all,s.mood<0?active.mood.negative:active.mood.nonnegative];
  if(s.mood<=-20)rows.push(active.mood.low);
  for(const r of rows){
    r.decisions++;
    if(!s.neighbours)r.noNeighbours++;
    else if(!s.socialReady)r.cooldown++;
    else if(!s.companion)r.noFreshCompanion++;
    else r.companion++;
    if(s.belonging>0){
      r.belongingPositive++;
      if(s.company>=s.belonging)r.companyMasksBelonging++;
      else r.belongingAboveCompany++;
    }
    if(s.moodContribution>0){r.positiveRawContribution++;r.contributionSum+=s.moodContribution;}
    if(s.rawTalk)r.rawOffered++;
    if(final)r.finalOffered++;
    if(allowedTalk)r.allowedOffered++;
    if(talk)r.decisionOffered++;
    if(chosen==='talk')r.chosenTalk++;
    if(s.rawTalk&&!final&&s.needsBlocked)r.rawFilteredByNeeds++;
    if(s.rawTalk&&!final&&s.underAttack)r.rawFilteredUnderAttack++;
    if(talk&&chosen!==null&&chosen!=='talk'){
      r.otherChosen++;if(selected&&selected.score>talk.score)r.otherHigherScore++;
    }
    if(s.rawTalk&&s.moodContribution>0)r.positiveContributionOffered++;
    if(chosen==='talk'&&s.moodContribution>0)r.positiveContributionChosen++;
  }
}
