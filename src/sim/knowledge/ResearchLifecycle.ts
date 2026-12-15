/** Existing research lifecycle, independent of the observation/teaching pass.
 * Person remains the owner of ideas, technology levels and beliefs. The caller
 * supplies the existing clock, RNG and situated candidate reader; this is not
 * an optional module or a new decision policy. */
import type { Person } from '../entities/Person.ts';
import type { RNG } from '../core/RNG.ts';
import type { KnowledgeConfig } from '../core/Config.ts';
import { TECH, TECH_EFFECTS, difficultyOf, tierOf, type Tech } from './Tech.ts';
import { MAX_IDEAS, TRIES_TO_TEST, type Idea, type Spark } from './Synthesis.ts';
import { ITEMS } from '../entities/Item.ts';
import { RECIPES } from '../entities/Recipe.ts';
import { telemetry } from '../core/Telemetry.ts';
import { t, genderOf } from '../../i18n/i18n.ts';
import { curiosityNeed } from '../ai/Temperament.ts';
import { techWord, unlockedBy } from './KnowledgeText.ts';
import { activeDiscoveryAudit } from './DiscoveryAudit.ts';

interface ResearchContext {
  rng: RNG;
  tick: number;
  ticksPerDay: number;
  knowledge: KnowledgeConfig;
  onInsight: (person: Person, text: string, kind: 'idea' | 'gain' | 'setback') => void;
}

/**
 * What one recent sitting-and-thinking is worth to the chance of an idea, and
 * the ceiling on stacking them.
 *
 * Small on purpose, and capped for the reason `Brain` gives for everything in
 * this corner of the game: conception is the one number this project's
 * changelog has the longest history of overtuning by accident. At the cap a
 * habitual thinker is 70% likelier to have an idea on a day one was available
 * to them anyway — which is a real advantage over somebody who never sits
 * down, and is nothing like a second conception rate.
 */
const REFLECTION_PER = 0.35;
const REFLECTION_CAP = 0.7;
/**
 * Insight knocked off by a trial that went badly.
 *
 * Much smaller than the 0.25 this shipped with, and it no longer decides
 * anything on its own: progress towards proving a design is `Idea.proof`, which
 * only goes up. This is the sting, not the setback.
 */
const FAILED_TRIAL_INSIGHT = 0.08;

/**
 * How far trials that went *badly* can carry a design on their own.
 *
 * That at least one trial has to go *well* is guaranteed by the control flow
 * below — only the passing branch calls `prove` — so this is not what enforces
 * it, and a first version of this comment claiming otherwise was wrong: a test
 * written against that claim passed with the ceiling removed, because nothing
 * was resting on it.
 *
 * What it actually buys is an honest bar. Progress towards a proof is drawn in
 * the Self tab and the tech web, and without a ceiling a run of failures under a
 * generous `failedTrialCredit` fills it to the brim and parks it there, so the
 * player reads a full bar beside a design that is not proven and never will be
 * until a trial goes well. It stays below one so that a full bar means proven.
 */
const FAILED_TRIAL_CEILING = 0.9;

/**
 * Days a fully worked-out idea may sit unbuilt before its owner gives up on it.
 *
 * Without this an idea whose materials never turn up occupies one of two slots
 * for the rest of a life, and the person never thinks of anything again. The
 * escape has to exist even once every prototype cost is satisfiable, because
 * the *world* decides whether four reeds are ever in the same hands as an idea
 * about cordage, and it sometimes decides no.
 */
const STALE_DAYS = 90;

/**
 * A practice that has been used often enough to stop being an experiment.
 *
 * The counterpart of `ActionSystem.doPrototype`, and the reason that verb no
 * longer has to pretend plant lore is a thing you build out of four berries.
 * A device is tried by making one; a practice is tried by doing it, and
 * `Person.noteDid` has been counting. At `TRIES_TO_TEST` the idea moves onto
 * the same bench every prototype stands on and `testPrototypes` takes it
 * from there — one lifecycle, two roads in.
 *
 * Announced, like every other stage change. A stage that moved silently
 * would leave the panel saying something new with nothing to explain why.
 */
export function settleIntoPractice(person: Person, ctx: ResearchContext): void {
  for (const idea of person.ideas) {
    if (idea.stage !== 'researching') continue;
    const def = TECH[idea.tech];
    if (def.kind !== 'practice') continue;
    // Two roads, and the owner named both: plant lore "should improve by
    // harvesting **and** thinking about it". Half a dozen times out in the
    // field is the fast one; thinking it all the way through to a full
    // insight is the slow one, and it is what keeps a practice whose work
    // is rare from being unreachable rather than merely hard.
    //
    // The slow road is not a consolation prize, it is the difference between
    // this being a design and being a dead end. Measured without it,
    // herbalism was conceived twelve times in a century-long run and tried
    // none, because `tend` only happens when somebody is hurt and a healer
    // is standing over them — so every one of those twelve ideas sat in one
    // of two idea slots until it went stale.
    const tried = idea.tries >= TRIES_TO_TEST;
    if (!tried && idea.insight < 1) continue;

    idea.stage = 'prototyped';
    telemetry.count((tried ? 'practised_' : 'reasoned_out_') + idea.tech);
    person.chronicle.push({
      tick: ctx.tick,
      ageDays: person.age,
      text: tried
        ? t('had been going about {tech} their own way long enough to believe in it', { tech: techWord(def) })
        : t('had thought {tech} through as far as thinking would take it', { tech: techWord(def) }),
      kind: 'did',
    });
    ctx.onInsight(person, tried
      ? t('has made a habit of {tech}', { tech: techWord(def) })
      : t('has {tech} worked out, in theory', { tech: techWord(def) }), 'idea');
  }
}

/**
 * Giving up on an idea that has been thought all the way through and never
 * built, because whatever it needed never turned up.
 *
 * This is a refusal like any other and it says so: the chronicle records it
 * and the player watching gets told. An idea that silently evaporated would
 * look exactly like one that was never had.
 */
export function abandonStaleIdeas(person: Person, ctx: ResearchContext): void {
  for (const idea of [...person.ideas]) {
    if (idea.stage !== 'researching' || idea.insight < 1) continue;
    if (ctx.tick - idea.conceivedTick < STALE_DAYS * ctx.ticksPerDay) continue;

    const def = TECH[idea.tech];
    person.ideas = person.ideas.filter(other => other !== idea);
    telemetry.count('idea_abandoned_' + idea.tech);
    person.chronicle.push({
      tick: ctx.tick,
      ageDays: person.age,
      // Two different failures, and saying the wrong one is worse than
      // saying nothing: a device was never built because the materials never
      // turned up, and a practice was never tried because they never got
      // round to doing the thing it was about.
      text: def.kind === 'practice'
        ? t('gave up on {tech}, never having put it to use', { tech: techWord(def) })
        : t('gave up on {tech} for want of the materials', { tech: techWord(def) }),
      kind: 'did',
    });
    ctx.onInsight(person, t('gave up on {tech}', { tech: techWord(def) }), 'setback');
  }
}

/**
 * Having an idea.
 *
 * Where a uniform pick from `reachableFrom` used to be. The need-pressure
 * multiplier that used to sit in this formula is gone, and deliberately: cold
 * *is* the reason clothing occurred to you, it is an ingredient of the spark
 * that fired, and multiplying by it as well would be counting it twice.
 */
export function tryConceive(person: Person, ctx: ResearchContext, routesFor: () => { tech: Tech; spark: Spark; index: number }[]): void {
  if (person.ideas.length >= MAX_IDEAS) return;

  const routes = routesFor();
  if (routes.length === 0) return;

  // Weighted pick across every route open at once, so a person standing in
  // two situations is likelier to think of something than a person standing
  // in one, and the heavier route is the one they usually arrive by.
  let total = 0;
  for (const route of routes) total += route.spark.weight;
  let roll = ctx.rng.next() * total;
  let chosen = routes[routes.length - 1]!;
  for (const route of routes) {
    roll -= route.spark.weight;
    if (roll <= 0) { chosen = route; break; }
  }

  const def = TECH[chosen.tech];
  // Curiosity is whether you look; intelligence is whether you see it when
  // you do; skill is whether you have handled the materials enough to notice
  // anything at all. All three, because any one alone produces a caricature.
  const curiosity = 0.3 + curiosityNeed(person) * 1.7;
  const wit = 0.6 + person.traits.intelligence * 0.8;
  const competence = 0.2 + person.skills[def.skill] / 60;
  // Note 4's second half: having actually sat down and thought. `curiosity`
  // above is whether you are the sort of person who looks; this is whether
  // you did.
  //
  // Read off the decayed tally rather than `notice.lately`, which is a
  // boolean at `LATELY_ENOUGH = 1`. That threshold is right for the spark
  // table, where an ingredient has to be either present or absent, and wrong
  // here: reflection is measurably rarer than daily — around 374 occasions
  // across fifty lifetimes — so a threshold would hand the entire effect to
  // whoever happened to be over it that morning and nothing at all to
  // everybody else. A tally of 0.4 is a person who sat and thought the day
  // before yesterday, and that is worth something.
  //
  // **Deliberately not `conceptionBase`**, which is the lever this project's
  // own record says has never been the right one. This multiplies the chance
  // for the people who did the thing; raising the base would have raised it
  // for everybody, including for the people the note is contrasting them
  // with.
  const reflection = 1 + Math.min(
    REFLECTION_CAP, (person.lately.get('reflect') ?? 0) * REFLECTION_PER
  );

  const chance =
    (ctx.knowledge.conceptionBase / difficultyOf(chosen.tech, ctx.knowledge)) *
    chosen.spark.weight * curiosity * wit * competence * reflection;
  const conceived = ctx.rng.chance(chance);
  if (activeDiscoveryAudit) {
    activeDiscoveryAudit.observeSelection(routes, chosen, {
      chance, curiosity, wit, competence, reflection,
    }, conceived);
  }
  if (!conceived) return;

  const idea: Idea = {
    tech: chosen.tech,
    stage: 'conceived',
    insight: 0,
    story: chosen.spark.story,
    conceivedTick: ctx.tick,
    effort: 0,
    discussedWith: [],
    trials: 0,
    proof: 0,
    failedTests: 0,
    tries: 0,
  };
  person.ideas.push(idea);
  person.noteDiscovery();
  telemetry.count('conceived_' + chosen.tech);
  // Per route, not just per technology: `sparks-are-various` asks whether the
  // web has more than one way in, and only this counter can answer it.
  telemetry.count('spark_' + chosen.tech + '_' + chosen.index);
  if (chosen.spark.needs.some(need => need.kind === 'wanting')) {
    telemetry.count('spark_wanting_' + chosen.tech + '_' + chosen.index);
  }
  person.chronicle.push({
    tick: ctx.tick,
    ageDays: person.age,
    text: t('had an idea about {tech}: {story}', {
      tech: techWord(def), story: t(chosen.spark.story, { g: genderOf(person) }),
    }),
    kind: 'milestone',
  });
  ctx.onInsight(person, t('an idea about {tech}', { tech: techWord(def) }), 'idea');
}

/**
 * Finding out whether a prototype works.
 *
 * A roll rather than an action, because the honest description of testing is
 * that somebody uses the thing for a few days and one of those uses settles
 * it. `techPower` already hands a prototype half its effect for exactly this
 * reason: the world has to actually use the thing before it can find out.
 *
 * Both outcomes have to happen. A test that always passes is a delay with a
 * dice roll drawn over it, which is what `prototypes-can-fail` guards.
 */
export function testPrototypes(person: Person, ctx: ResearchContext): void {
  for (const idea of [...person.ideas]) {
    if (idea.stage !== 'prototyped') continue;
    if (!ctx.rng.chance(ctx.knowledge.trialChance)) continue;

    const def = TECH[idea.tech];
    const chance = Math.min(0.9,
      0.2 + person.skillFactor(def.skill) * 0.35 + idea.insight * 0.35
      + (person.traits.intelligence - 0.5) * 0.2);

    idea.trials++;
    person.noteDiscovery();
    const step = 1 / Math.max(1, ctx.knowledge.trialsToProve);

    if (!ctx.rng.chance(chance)) {
      // A failed trial no longer undoes the work. It used to cost a quarter of
      // the insight, set the stage back to `researching` **and leave the
      // prototype materials spent**, so a second go at cordage wanted another
      // three thatch and the panel said "Needs 3 thatch to build one" for the
      // third time. From inside the game that is indistinguishable from being
      // stuck, which is exactly how the owner reported it. Progress towards
      // proving a design only ever goes up; luck decides how long it takes.
      idea.failedTests++;
      idea.proof = Math.min(
        FAILED_TRIAL_CEILING, idea.proof + step * ctx.knowledge.failedTrialCredit);
      idea.insight = Math.max(0, idea.insight - FAILED_TRIAL_INSIGHT);
      telemetry.count('prototype_failed');
      person.chronicle.push({
        tick: ctx.tick,
        ageDays: person.age,
        text: t('tried out a {tech} and it did not work', { tech: techWord(def) }),
        kind: 'did',
      });
      ctx.onInsight(person, t('{tech} did not work', { tech: techWord(def) }), 'setback');
      continue;
    }

    idea.proof = Math.min(1, idea.proof + step);
    telemetry.count('prototype_trial_passed');
    if (idea.proof >= 1) {
      prove(person, idea, ctx);
      continue;
    }
    // A trial that went well without settling it. Said out loud because the
    // whole complaint about the old model was that the days between the
    // prototype and the proof were silent.
    ctx.onInsight(person, t('{tech} is beginning to work', { tech: techWord(def) }), 'gain');
  }
}

/** A prototype that worked. The technology enters the world. */
function prove(person: Person, idea: Idea, ctx: ResearchContext): void {
  const def = TECH[idea.tech];
  const learnedNow = !person.knownTech.has(idea.tech);
  person.knownTech.add(idea.tech);
  if (learnedNow) person.noteDiscovery();
  if (idea.tech === 'cooking') {
    // Proving cooking means the inventor has actually tested the first roast.
    // Recording that result is the evidence the food scorer needs; otherwise
    // nobody has reason to cook and the new recipe deadlocks behind tasting it.
    person.beliefs.learn('eat:roast_meat', ITEMS.meat!.nutrition + 10, 0.3, 'own', ctx.tick);
    person.beliefs.learn('eat:roast_fish', ITEMS.fish!.nutrition + 8, 0.3, 'own', ctx.tick);
  }
  // A craft that makes food is proven by tasting the first of it, the same
  // evidence `cooking` records above, so the food scorer has a belief to read
  // and `shareTechBeliefs` something to pass on. Craft nodes only: the other
  // food recipes have never needed it and are left exactly as they were.
  if (tierOf(idea.tech) === 'craft') {
    for (const recipe of Object.values(RECIPES)) {
      if (recipe.tech !== idea.tech) continue;
      for (const itemId of Object.keys(recipe.output)) {
        const nutrition = ITEMS[itemId]?.nutrition ?? 0;
        if (nutrition > 0) person.beliefs.learn('eat:' + itemId, nutrition, 0.3, 'own', ctx.tick);
      }
    }
  }
  person.techLevel.set(idea.tech, 0);
  idea.stage = 'proven';
  // Insight is spent proving it. What refills it from here raises the level
  // of the design rather than proving it again.
  idea.insight = 0;
  telemetry.count('proven_' + idea.tech);
  telemetry.count('discovered_' + idea.tech);
  person.chronicle.push({
    tick: ctx.tick,
    ageDays: person.age,
    text: idea.failedTests === 0
      ? t('worked out {tech}', { tech: techWord(def) })
      : idea.failedTests === 1
        ? t('worked out {tech}, after {n} try that failed', { tech: techWord(def), n: 1 })
        : t('worked out {tech}, after {n} tries that failed', { tech: techWord(def), n: idea.failedTests }),
    kind: 'milestone',
  });
  // Say what it is *for*, not only that it happened. A technology that unlocks
  // nothing you can point at — cordage is the case the owner hit — otherwise
  // arrives as a line of text and no visible change anywhere in the game.
  const unlocked = unlockedBy(idea.tech);
  ctx.onInsight(
    person,
    unlocked !== null
      ? t('worked out {tech} — can now {what}', { tech: techWord(def), what: unlocked })
      : t('worked out {tech} — {what}', {
        tech: techWord(def),
        what: t(TECH_EFFECTS[idea.tech].summary).toLowerCase().replace(/.$/, ''),
      }),
    'gain');
}

/**
 * Adds insight to an idea and handles everything that crossing a line means.
 *
 * Called by `ponder` and `discuss`, which are the only two ways insight ever
 * moves upward. One function rather than two because the stage machine is the
 * fiddly part and two copies of it would drift.
 *
 * Returns a line describing what changed, or null if the idea merely got
 * closer to something.
 */
export function advanceResearch(person: Person, idea: Idea, amount: number, tick: number): string | null {
  // An idea that has already retired at its ceiling is nobody's any more.
  // Nothing in the game can reach one — `workableIdea` reads `person.ideas`
  // on both sides — but without this guard the ceiling is enforced by where
  // the callers happen to look rather than by the rule itself, and a caller
  // added later would quietly refine a technology forever.
  if (!person.ideas.includes(idea)) return null;
  const def = TECH[idea.tech];
  if (idea.stage === 'conceived') idea.stage = 'researching';
  idea.insight = Math.min(1, idea.insight + amount);

  // A proven design that has been thought about all the way round again is a
  // better design. This is the only thing that raises `techPower` above 1.
  if (idea.stage === 'proven' && idea.insight >= 1) {
    const level = (person.techLevel.get(idea.tech) ?? 0) + 1;
    person.techLevel.set(idea.tech, level);
    person.noteDiscovery();
    idea.insight = 0;
    telemetry.count('refined_' + idea.tech);
    person.chronicle.push({
      tick,
      ageDays: person.age,
      text: t('improved their {tech}', { tech: techWord(def) }),
      kind: 'did',
    });
    // At the ceiling there is nothing left to fix, and the idea retires —
    // which is also what frees the slot for the next one. Without this a
    // long-lived expert would fill both slots forever and never think of
    // anything again.
    if (level >= def.maxRefinement) {
      person.ideas = person.ideas.filter(other => other !== idea);
      telemetry.count('mastered_' + idea.tech);
    }
    return t('improved their {tech}', { tech: techWord(def) });
  }
  return null;
}

