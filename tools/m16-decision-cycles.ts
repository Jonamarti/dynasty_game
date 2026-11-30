/** Read-only actor-window diagnostics. Flags are screening candidates, not proven wasted time. */
import type { Person } from '../src/sim/entities/Person.ts';

type Counts = Record<string,number>;
const add=(c:Counts,k:string,n=1)=>{c[k]=(c[k]??0)+n;};
const survival = new Set(['hunger','thirst','rest','warmth']);
type Needs=Pick<Person['needs'],'hunger'|'thirst'|'fatigue'|'cold'>;
const needsOf=(p:Person):Needs=>({hunger:p.needs.hunger,thirst:p.needs.thirst,fatigue:p.needs.fatigue,cold:p.needs.cold});
const needFor:Record<string,keyof Needs>={hunger:'hunger',thirst:'thirst',rest:'fatigue',warmth:'cold'};
export function family(action:string,drive:string|null):string {
  if(['sleep','rest'].includes(action)) return 'rest';
  if(action==='shelter') return 'warmth';
  if(['drink','ask_water'].includes(action)) return 'thirst';
  if(['eat','forage','fish','hunt','pick'].includes(action)) return drive==='thirst'?'thirst':'hunger';
  if(['take','pickup','explore'].includes(action) && (drive==='hunger'||drive==='thirst')) return drive;
  if(action==='go_home') return 'home';
  return action;
}
type Choice={tick:number;action:string;family:string;goal:string;needs:Needs;x:number;y:number};
type Window={
  personId:number; startTick:number; lastTick:number; firstNeeds:Needs; lastNeeds:Needs;
  choices:number; transitions:number; sameActionRetargets:number; repeatedChoices:number;
  firstChoices:Choice[]; lastChoices:Choice[]; recentFamilies:string[];
  alternations:Counts; stops:Counts; immediateStops:Counts;
  executionTicks:Counts; relief:Needs; distance:number; lastChoice:Choice|null;
};
function describe(w:Window) {
  const repeats=Object.fromEntries(Object.entries(w.stops).filter(([,n])=>n>=3));
  const pairs=Object.keys(w.alternations);
  const lowReliefPairs=pairs.filter(pair=>pair.split('|').filter(f=>survival.has(f))
    .every(f=>w.relief[needFor[f]!] < 1));
  return {personId:w.personId,startTick:w.startTick,lastTick:w.lastTick,
    firstNeeds:w.firstNeeds,lastNeeds:w.lastNeeds,choices:w.choices,transitions:w.transitions,
    sameActionRetargets:w.sameActionRetargets,repeatedChoices:w.repeatedChoices,
    firstChoices:w.firstChoices,lastChoices:w.lastChoices,
    alternations:w.alternations,repeatedStops:repeats,stops:w.stops,immediateStops:w.immediateStops,
    executionTicks:w.executionTicks,relief:w.relief,distance:w.distance,lowReliefPairs};
}
type Report=ReturnType<typeof describe>;
export class DecisionCycleWatch {
  private active=new Map<number,Window>();
  private recent=new Map<number,Report[]>();
  private byActor=new Map<number,Counts>();
  private totals:Counts={};
  private exampleList:Report[]=[];
  private pairCounts:Counts={};
  private stopCounts:Counts={};
  readonly windowTicks:number;
  constructor(ticksPerDay:number) {this.windowTicks=Math.max(1,Math.floor(ticksPerDay/4));}
  private window(p:Person,tick:number):Window {
    const startTick=Math.floor(tick/this.windowTicks)*this.windowTicks;
    const prev=this.active.get(p.id);
    if(prev?.startTick===startTick) {prev.lastTick=tick;prev.lastNeeds=needsOf(p);return prev;}
    if(prev) this.finish(prev);
    const w:Window={personId:p.id,startTick,lastTick:tick,firstNeeds:needsOf(p),lastNeeds:needsOf(p),
      choices:0,transitions:0,sameActionRetargets:0,repeatedChoices:0,
      firstChoices:[],lastChoices:[],recentFamilies:[],alternations:{},stops:{},immediateStops:{},
      executionTicks:{},relief:{hunger:0,thirst:0,fatigue:0,cold:0},distance:0,lastChoice:null};
    this.active.set(p.id,w);return w;
  }
  choice(p:Person,tick:number,action:string):void {
    const w=this.window(p,tick);
    const drive=p.commitment?.drive??null;
    const group=family(action,drive);
    const goal=p.commitment?.goal??JSON.stringify([p.targetNodeId,p.targetTreeId,p.targetAnimalId,p.targetBuildingId,p.targetPersonId,p.targetPileId,p.targetItemId,p.targetX,p.targetY]);
    const c:Choice={tick,action,family:group,goal,needs:needsOf(p),x:p.x,y:p.y};
    w.choices++;
    if(w.lastChoice) {
      if(w.lastChoice.family!==group) w.transitions++;
      if(w.lastChoice.action===action) {
        if(w.lastChoice.goal!==goal) w.sameActionRetargets++;
        else w.repeatedChoices++;
      }
    }
    if(w.recentFamilies.at(-1)!==group) {
      w.recentFamilies.push(group);
      if(w.recentFamilies.length>4) w.recentFamilies.shift();
      const [a,b,c,d]=w.recentFamilies;
      if(a&&b&&c&&d&&a===c&&b===d&&a!==b&&(survival.has(a)||survival.has(b))) {
        add(w.alternations,[a,b].sort().join('|'));
      }
    }
    if(w.firstChoices.length<8) w.firstChoices.push(c);
    w.lastChoices.push(c); if(w.lastChoices.length>16) w.lastChoices.shift();
    w.lastChoice=c;
  }
  stop(p:Person,tick:number,action:string,reason:string):void {
    const w=this.window(p,tick);
    const key=action+':'+reason;
    add(w.stops,key);
    if(w.lastChoice?.tick===tick&&w.lastChoice.action===action) add(w.immediateStops,key);
  }
  beforeExecute(p:Person,tick:number) {
    const w=this.window(p,tick);
    return {w,action:p.action,needs:needsOf(p),x:p.x,y:p.y};
  }
  afterExecute(p:Person,b:ReturnType<DecisionCycleWatch['beforeExecute']>):void {
    const w=b.w;
    add(w.executionTicks,b.action);
    for(const k of Object.keys(b.needs) as (keyof Needs)[]) w.relief[k]+=Math.max(0,b.needs[k]-p.needs[k]);
    w.distance+=Math.hypot(p.x-b.x,p.y-b.y); w.lastNeeds=needsOf(p);
  }
  recentFor(id:number,tick:number):Report[] {
    const earliest=tick-12*this.windowTicks;
    const recent=(this.recent.get(id)??[]).filter(r=>r.lastTick>=earliest);
    const active=this.active.get(id);
    return active ? [...recent,describe(active)] : recent;
  }
  private finish(w:Window):void {
    const r=describe(w);
    const executions=Object.values(w.executionTicks).reduce((a,b)=>a+b,0);
    const actor=this.byActor.get(w.personId)??{};
    const record=(k:string,n=1)=>{add(this.totals,k,n);add(actor,k,n);};
    record('windows'); record('executionCalls',executions);
    record('choices',w.choices); record('familyTransitions',w.transitions);
    record('sameActionRetargets',w.sameActionRetargets); record('repeatedChoices',w.repeatedChoices);
    record('immediateStopCalls',Object.values(w.immediateStops).reduce((a,b)=>a+b,0));
    const alternating=Object.keys(w.alternations).length>0;
    const repeated=Object.keys(r.repeatedStops).length>0;
    if(alternating) {record('alternatingWindows');record('executionCallsInAlternatingWindows',executions);}
    if(repeated) record('repeatedStopWindows');
    if(r.lowReliefPairs.length>0) {
      record('lowObservedReliefAlternatingWindows');
      record('executionCallsInLowReliefAlternatingWindows',executions);
    }
    for(const [k,n] of Object.entries(w.alternations)) add(this.pairCounts,k,n);
    for(const [k,n] of Object.entries(r.repeatedStops)) add(this.stopCounts,k,n);
    if(alternating||repeated) {
      const list=this.recent.get(w.personId)??[];
      list.push(r);if(list.length>12) list.shift();this.recent.set(w.personId,list);
      if(this.exampleList.length<40) this.exampleList.push(r);
    }
    this.byActor.set(w.personId,actor);
  }
  finishAll() {
    for(const w of this.active.values()) this.finish(w);
    this.active.clear();
    return {windowTicks:this.windowTicks,totals:this.totals,pairCounts:this.pairCounts,
      repeatedStopCounts:this.stopCounts,byActor:Object.fromEntries(this.byActor),examples:this.exampleList};
  }
}
