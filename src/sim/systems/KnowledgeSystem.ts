/**
 * Discovery, research, teaching, watching, and forgetting.
 *
 * Knowledge spreads three ways, and they are deliberately very different in
 * cost and reliability:
 *
 *  - **Discovery** is rare, solitary and *situated*. It is no longer a uniform
 *    pick from whatever is reachable: an idea is sparked by what is in your
 *    head together with what is in your hands, underfoot, on your mind and in
 *    front of you. See `knowledge/Synthesis.ts`.
 *  - **Teaching** is fast, deliberate and needs both parties present and
 *    willing. It is what the `teach` skill has been waiting for since M0.
 *  - **Watching** is slow, passive and free. Stand near someone using a thing
 *    for long enough and you may work out the trick of it.
 *
 * There is no fourth way, and in particular there is no global unlock. If
 * everybody who knows how to fire clay dies in one winter, the world does not
 * know how to fire clay any more, and the granary stops being buildable until
 * somebody works it out again.
 *
 * ## Discovery is a lifecycle, not a roll
 *
 * Conceiving of a thing is the *start*. A person then researches it by thinking
 * and by talking to people whose skills bear on it, makes breakthroughs, builds
 * a prototype, finds out whether it works — a test can fail — and afterwards
 * refines the design to a per-technology ceiling. Conception lives here;
 * research and prototyping are actions in `ActionSystem`, because they take
 * time a person could have spent eating and the scorer has to weigh that.
 */
import type { Person } from '../entities/Person.ts';
import { LATELY_ENOUGH, NEEDS } from '../entities/Person.ts';
import type { RNG } from '../core/RNG.ts';
import type { SpatialHash } from '../core/SpatialHash.ts';
import type { World, Biome } from '../core/World.ts';
import type { Season } from '../core/TimeManager.ts';
import type { KnowledgeConfig, LearningConfig, CarryConfig } from '../core/Config.ts';
import {
  TECH, TECHS, prerequisitesMet, scaled, tierOf, type Tech, type TechTier,
} from '../knowledge/Tech.ts';
import { BUILDINGS, type Building } from '../entities/Building.ts';
import type { ItemPile } from '../entities/ItemPile.ts';
import { RECIPES } from '../entities/Recipe.ts';
import { ITEMS } from '../entities/Item.ts';
import { GARMENT_SLOTS } from '../entities/Equipment.ts';
import {
  MAX_IDEAS, sparkFires, type Idea, type Notice, type Spark,
} from '../knowledge/Synthesis.ts';
import { telemetry } from '../core/Telemetry.ts';
import { activeWorkEvidenceAudit } from '../knowledge/WorkEvidenceAudit.ts';
import { t } from '../../i18n/i18n.ts';
import { GARMENT_WARMTH_PRIOR, techAppeal } from '../ai/Beliefs.ts';
import { techWord } from '../knowledge/KnowledgeText.ts';
import { settleIntoPractice, abandonStaleIdeas, tryConceive, testPrototypes, advanceResearch } from '../knowledge/ResearchLifecycle.ts';
import { activeDiscoveryAudit } from '../knowledge/DiscoveryAudit.ts';

// `CONCEPTION_BASE`, `TEST_CHANCE`, the number of trials a design needs and what
// a failed one is worth all live in `Config.knowledge` now rather than here.

// The owner asked for them to be adjustable, and a scenario has as much right to
// move the pace of discovery as it has to shorten a season.

// The two observation chances moved to `Config.learning` for the same reason
// the research numbers above moved to `Config.knowledge`: they are the cheapest
// of the four transmission channels — free, passive, and slow enough that a band
// still needs somebody to sit down and explain — and how fast knowledge spreads
// without being taught is exactly a difficulty setting. A child's is nearly
// three times an adult's because a child spends its whole day underfoot while
// the people around it work, where an adult watching is an adult not working.

/** How far you have to be to learn by watching. */
const WATCHING_RANGE = 5;

/**
 * Above this a need is something you are actively feeling, not background.
 *
 * Set below the interruption thresholds in `ActionSystem`, and that is the
 * whole reason for the number. Those thresholds are where a need *parks* —
 * work continues right up to the line and stops there — so a population's
 * hunger settles at 40 and its thirst at 35, and anything above those is
 * reached only by someone in real trouble. At 40 the fire branch of the tree
 * was measurably unreachable: every route into `firemaking` wanted cold, cold
 * is answered by shelter at 25, and across a two-year run nobody in the world
 * ever made fire where the previous build had eight people doing it.
 */
const FELT_AT = 30;

/**
 * Salience below which a memory is too faint to put an idea in anybody's head.
 *
 * A threshold on salience rather than on age, because `Memory.decay` already
 * ages entries once a day and a second notion of "recent" would drift from the
 * first one.
 */
const WITNESS_SALIENCE = 0.15;

/**
 * Nightly chance, per roof with both an adult and a child under it, that a
 * lesson is even attempted at the hearth.
 *
 * M11 phase 9b. Deliberately a second gate in front of `teach`'s own success
 * roll rather than a replacement for it: some nights nobody under the roof
 * has it in them to explain anything, and `teach` still decides whether the
 * explanation, once offered, actually lands. Set high enough that a roof
 * shared for a season sees several lessons — this is meant to be the
 * cheapest channel in the game, not a rare one — and tuned against
 * `knowledge-is-passed-on`/`children-are-taught` rather than chosen by feel.
 */
const HEARTH_LESSON_CHANCE = 0.15;

export interface KnowledgeContext {
  observerSight?: (person: Person) => number;
  rng: RNG;
  tick: number;
  peopleHash: SpatialHash<Person>;
  world: World;
  season: Season;
  ticksPerDay: number;
  knowledge: KnowledgeConfig;
  learning: LearningConfig;
  wantAt?: number;
  /** M15 phase 11b: nearby piles and sites/stores widen `Notice.holding`. */
  pileHash: SpatialHash<ItemPile>;
  buildingHash: SpatialHash<Building>;
  carry: CarryConfig;
  /**
   * Announces something worth a floater and a chronicle line: an idea, a
   * breakthrough, a prototype that failed, a design proven or improved.
   *
   * Routed out rather than pushed straight at the renderer for the usual
   * reason — nothing under `src/sim/` may touch the DOM — and because the
   * decision about whose insights are worth showing belongs to whoever knows
   * which person the player is watching.
   */
  onInsight: (person: Person, text: string, kind: 'idea' | 'gain' | 'setback') => void;
}

export class KnowledgeSystem {
  /**
   * The daily pass: conception, observation, and the testing of prototypes.
   *
   * Children are skipped for *conception* — a nine-year-old does not invent
   * hafting, and an idea needs years of work behind it that a child does not
   * have — but they watch, and they can be taught. Before phase 4 they were
   * skipped wholesale, so a parent could not pass anything at all to their own
   * child and every technology in the world had to be re-derived by each
   * generation from nothing. That is not how any of this works.
   *
   * The decay of what they have been doing runs for everybody either way, or a
   * child's tallies would sit frozen until their fourteenth birthday and then
   * spark everything at once.
   */
  daily(people: Person[], ctx: KnowledgeContext): void {
    for (const person of people) {
      if (!person.alive) continue;
      person.decayRecent();
      if (person.isChild) {
        this.tryObserve(person, ctx);
        continue;
      }
      settleIntoPractice(person, ctx);
      abandonStaleIdeas(person, ctx);
      if (activeDiscoveryAudit) {
        // Counterfactual availability is also useful when both idea slots
        // are occupied. Notice and conceivable only read the present state.
        const notice = this.notice(person, ctx);
        const routes = this.conceivable(person, notice);
        activeDiscoveryAudit.observeDay(person, notice, routes, ctx.tick);
        tryConceive(person, ctx, () => routes);
      } else {
        tryConceive(person, ctx, () => this.conceivable(person, this.notice(person, ctx)));
      }
      testPrototypes(person, ctx);
      this.tryObserve(person, ctx);
    }
  }

  /**
   * Everything about a person that could set an idea off, gathered once.
   *
   * Public because the tech web asks the same question to answer "why not" on a
   * node the player is hovering, and the panel must be reading the same
   * situation the simulation decides on. Two definitions of "what is on your
   * mind" is one too many.
   */
  notice(person: Person, ctx: {
    world: World; season: Season; wantAt?: number;
    tick: number; ticksPerDay: number; carry: CarryConfig;
    pileHash: SpatialHash<ItemPile>; buildingHash: SpatialHash<Building>;
  }): Notice {
    const holding = new Set<string>();
    for (const [itemId, count] of person.inventory.entries()) {
      if (count > 0) holding.add(itemId);
    }

    // M15 phase 11b. The name stays `holding` in the data (a wide rename for
    // no gain), but with hands limited to a puñado this now means "handled":
    // carried, worked or delivered within `handledDays`, or sitting within
    // `handledReach` tiles in a pile, this band's own store, or a site's
    // delivered goods. Without this, a spark that needs `{ kind: 'holding',
    // item: 'wood' }` could never fire on the wood somebody just built a wall
    // with, because by the moment the idea would occur to them the wood is
    // already spent.
    const handledSince = ctx.tick - ctx.carry.handledDays * ctx.ticksPerDay;
    for (const [itemId, lastTick] of person.handled) {
      if (lastTick >= handledSince) holding.add(itemId);
    }
    for (const pile of ctx.pileHash.queryRadius(person.x, person.y, ctx.carry.handledReach)) {
      for (const [itemId, count] of pile.contents.entries()) if (count > 0) holding.add(itemId);
    }
    for (const building of ctx.buildingHash.queryRadius(person.x, person.y, ctx.carry.handledReach)) {
      if (building.ownerBandId !== person.bandId) continue;
      for (const [itemId, count] of building.store.entries()) if (count > 0) holding.add(itemId);
      for (const [itemId, count] of building.delivered.entries()) if (count > 0) holding.add(itemId);
    }

    const lately = new Set<string>();
    for (const [action, weight] of person.lately) {
      if (weight >= LATELY_ENOUGH) lately.add(action);
    }

    const feeling = new Set<string>();
    for (const need of NEEDS) {
      if (person.needs[need] >= FELT_AT) feeling.add(need);
    }
    const wanting = new Set(Object.entries(person.chronic)
      .filter(([, pressure]) => (pressure ?? 0) >= (ctx.wantAt ?? 0.3))
      .map(([drive]) => drive as import('../ai/Drives.ts').DriveId));

    // What they saw comes from two places, because "saw" covers two things: a
    // deed somebody else did in front of them, and the reason their own work
    // kept stopping. The first is already recorded by the memory system and is
    // read rather than copied; a second store of the same events would drift.
    const saw = new Set<string>();
    for (const [what, weight] of person.noticed) {
      if (weight >= LATELY_ENOUGH) saw.add(what);
    }
    for (const entry of person.memory.all()) {
      if (!entry.firsthand) continue;
      if (entry.salience < WITNESS_SALIENCE) continue;
      saw.add(entry.type);
    }

    const biome: Biome = ctx.world.biomeAt(Math.round(person.x), Math.round(person.y));
    return {
      knows: person.knownTech,
      holding,
      lately,
      feeling,
      wanting,
      place: biome,
      saw,
      season: ctx.season,
    };
  }

  /**
   * Every route into a technology this person could conceive of right now.
   *
   * `requires` gates understanding and `sparks` gates the idea occurring, and
   * both have to hold. A technology already known, or already being worked on,
   * is not a candidate — nobody has the same idea twice.
   */
  conceivable(person: Person, notice: Notice): { tech: Tech; spark: Spark; index: number }[] {
    const routes: { tech: Tech; spark: Spark; index: number }[] = [];
    for (const tech of TECHS) {
      if (person.knownTech.has(tech)) continue;
      if (person.ideaFor(tech)) continue;
      if (!prerequisitesMet(tech, person.knownTech)) continue;
      const sparks = TECH[tech].sparks;
      for (let index = 0; index < sparks.length; index++) {
        const spark = sparks[index]!;
        if (sparkFires(spark, notice)) routes.push({ tech, spark, index });
      }
    }
    return routes;
  }

  /** Existing public research entry point, shared by ponder and discuss. */
  advance(person: Person, idea: Idea, amount: number, tick: number): string | null {
    return advanceResearch(person, idea, amount, tick);
  }

  /**
   * Picking something up by being around someone who knows it.
   *
   * Slow and unreliable, but it is what stops a band from depending entirely on
   * whether the one person who knows a thing can be bothered to teach it.
   */
  private tryObserve(person: Person, ctx: KnowledgeContext): void {
    const chance = person.isChild
      ? ctx.learning.childObservationChance
      : ctx.learning.observationChance;
    if (!ctx.rng.chance(chance)) return;

    const neighbours = ctx.peopleHash.queryRadius(person.x, person.y, WATCHING_RANGE);
    const visible = Math.min(WATCHING_RANGE, ctx.observerSight?.(person) ?? WATCHING_RANGE);
    for (const other of neighbours) {
      if (!other.alive || other.id === person.id) continue;
      if (person.distanceTo(other) > visible) continue;
      // People also pick up practical expectations while watching somebody do
      // the work that produced them. Restrict the transfer to the demonstrated
      // activity: a remembered yield is not contagious just because two people
      // happen to stand together.
      let demonstrated = other.yieldKey;
      if (demonstrated === null && other.action === 'eat') {
        const itemId = other.eatenToday.keys().next().value as string | undefined;
        if (itemId !== undefined) demonstrated = 'eat:' + itemId;
      }
      if (demonstrated !== null) {
        const key = demonstrated;
        const lesson = other.beliefs.get(key);
        let copied = false;
        if (lesson) {
          const own = person.beliefs.get(key);
          if (!own || own.confidence < lesson.confidence) {
            person.beliefs.learn(key, lesson.value, 0.1 * lesson.confidence, 'seen', ctx.tick);
            telemetry.count('belief_seen_' + key.replace(':', '_'));
            copied = true;
          }
        }
        if (activeWorkEvidenceAudit && key.startsWith('yield:')) {
          activeWorkEvidenceAudit.recordExposure({ observer: person.id, actor: other.id,
            key, beliefSource: lesson?.source ?? null, copied });
        }
      }
      // A visibly worn layer in winter is public evidence that people use it
      // for warmth. The observer learns only a small prior from the visible
      // outfit; the only ownership check validates that visible equipment is
      // still real. The wearer's needs and private beliefs are never read.
      if (ctx.season === 'winter') {
        for (const slot of GARMENT_SLOTS) {
          const worn = other.equipment[slot];
          const garment = worn ? ITEMS[worn.item]?.garment : undefined;
          if (!worn || !garment || garment.slot !== slot || other.inventory.count(worn.item) < 1) continue;
          const key = 'warm:' + worn.item;
          if (person.beliefs.expect(key).confidence < 0.1) {
            person.beliefs.learn(key, GARMENT_WARMTH_PRIOR, 0.1, 'seen', ctx.tick);
          }
        }
      }
      for (const tech of other.knownTech) {
        if (person.knownTech.has(tech)) continue;
        if (!TECH[tech as Tech]) continue;
        // You can only pick up what you are equipped to understand.
        if (!TECH[tech as Tech].requires.every(r => person.knownTech.has(r))) continue;

        this.receive(person, tech as Tech);
        telemetry.count('observed_' + tech);
        if (person.isChild) telemetry.count('child_watched');
        return;
      }
    }
  }

  /**
   * Somebody comes to know a thing without having worked it out themselves.
   *
   * Level zero, always: what you were shown is the plain version of the design,
   * not the refined one its holder spent years improving. Any idea they had
   * about it is dropped, because there is nothing left to work out.
   */
  private receive(person: Person, tech: Tech): void {
    const learnedNow = !person.knownTech.has(tech);
    person.knownTech.add(tech);
    if (learnedNow) person.noteDiscovery();
    if (!person.techLevel.has(tech)) person.techLevel.set(tech, 0);
    person.ideas = person.ideas.filter(idea => idea.tech !== tech);
  }

  /**
   * Somebody takes a technology off a record.
   *
   * The same landing as being taught it — level zero, the plain design — but by
   * a different road, and one that does not need its author to be alive. This
   * is the only channel in the game that crosses a death.
   */
  receiveFromRecord(person: Person, tech: Tech): void {
    this.receive(person, tech);
    telemetry.count('recovered_' + tech);
  }

  /**
   * Somebody takes a `reminder` record's spark, not its answer.
   *
   * `ochre`'s whole point: a painting is legible to anybody who can recognise
   * what it shows, but what it shows is that a thing was done, not how. This
   * lands in exactly the state `tryConceive` would leave a lucky notice in —
   * `conceived`, insight zero — so the reader still has to think it through,
   * build a prototype and find out whether it works, the same as anybody who
   * arrived at the idea on their own. `person.ideaFor` and the length check
   * mirror `conceivable`'s own guards: no second idea about a thing already
   * being worked on, and no idea at all once both slots are full.
   */
  remindFromRecord(person: Person, tech: Tech, tick: number): boolean {
    if (person.ideaFor(tech) || person.ideas.length >= MAX_IDEAS) return false;
    person.ideas.push({
      tech,
      stage: 'conceived',
      insight: 0,
      story: 'a painting of it, left by somebody long gone',
      conceivedTick: tick,
      effort: 0,
      discussedWith: [],
      trials: 0,
      proof: 0,
      failedTests: 0,
      tries: 0,
    });
    person.noteDiscovery();
    telemetry.count('reminded_' + tech);
    return true;
  }

  /**
   * One person deliberately teaching another. Called by the action system.
   *
   * Returns what was taught, or null if there was nothing to pass on. Success
   * depends on the teacher's skill and the pupil's regard for them — you do not
   * learn much from somebody you have no time for.
   */
  teach(
    teacher: Person, pupil: Person, regard: number, tick: number, rng: RNG,
    // M15 phase 13b: small talk shows only recipes. Left out, every node is a
    // candidate, as before. A pair with no candidate returns before any draw,
    // so asking for `'craft'` costs nothing in a world that has no craft.
    only?: TechTier
  ): Tech | null {
    // A child can be taught and cannot teach. What they hold is real and
    // personal, but it is held at level 0 and it does not travel any further
    // until they are grown — which is also why the world's `knownTech` is
    // counted from adults. Knowing a thing and being able to explain it are
    // separated by about ten years.
    const teachable = this.teachableTechs(teacher, pupil, only);
    if (teachable.length === 0) return null;

    const ranked = teachable.map(tech => ({ tech, appeal: techAppeal(teacher, tech) }));
    const bestAppeal = Math.max(...ranked.map(row => row.appeal));
    const preferred = ranked.filter(row => row.appeal === bestAppeal).map(row => row.tech);
    // Keep one draw on the knowledge stream, including a single choice: it is
    // part of the seeded teaching contract and ties stay deterministic by RNG.
    const tech = preferred[rng.int(0, preferred.length - 1)]!;
    // The pupil's wits count as much as the teacher's skill here: an
    // explanation only lands if somebody on the other end can follow it.
    //
    // Two more factors, both M11 phase 9b: `tradition` was already what
    // decided whether an elder *chose* to teach (`Brain`'s `teach` and
    // `teach_child` scorers have weighted it since long before this
    // milestone) but never touched whether the lesson actually landed, which
    // is what this reads it for. `storytelling` is new outright — the oral
    // channel's whole reason for existing — and `scaled` gives it the usual
    // "no effect unlearned, up to 40% more at a proven design, further with
    // refinement" curve rather than a flat bonus that ignores how well the
    // teacher actually has the practice.
    const chance = Math.min(0.95,
      (0.25 + teacher.skillFactor('teach') * 0.5 + Math.max(0, regard) * 0.3
        + (pupil.traits.intelligence - 0.5) * 0.3
        + (teacher.traits.tradition - 0.5) * 0.15)
      * scaled(teacher, 'storytelling', 1.4));
    if (!rng.chance(chance)) {
      telemetry.count('teaching_failed');
      return null;
    }

    this.receive(pupil, tech);
    this.shareTechBeliefs(teacher, pupil, tech, tick);
    teacher.practice('teach', 2.5);
    telemetry.count('taught_' + tech);
    // Counted apart so `children-are-taught` can ask whether the channel that
    // phase 4 opened is actually carrying anything, and whether it is mostly
    // kin doing it.
    //
    // Named `child_taught_*` rather than `taught_child`: `knowledge-is-passed-on`
    // sums every counter beginning `taught_` to count lessons, so a second
    // counter under that prefix would have been added to the total and reported
    // twice as much teaching as happened.
    if (pupil.isChild) {
      telemetry.count('child_taught');
      const parent = pupil.motherId === teacher.id || pupil.fatherId === teacher.id;
      if (parent) telemetry.count('child_taught_by_parent');
    }
    const text = t('{teacher} taught {pupil} {tech}', {
      teacher: teacher.name, pupil: pupil.name, tech: techWord(TECH[tech]),
    });
    teacher.chronicle.push({ tick, ageDays: teacher.age, text, kind: 'did' });
    pupil.chronicle.push({ tick, ageDays: pupil.age, text, kind: 'milestone' });
    return tech;
  }

  /** Whether a lesson has any possible subject, without spending an RNG draw. */
  canTeach(teacher: Person, pupil: Person): boolean {
    return this.teachableTechs(teacher, pupil).length > 0;
  }

  private teachableTechs(teacher: Person, pupil: Person, only?: TechTier): Tech[] {
    if (teacher.isChild) return [];
    const teachable: Tech[] = [];
    for (const tech of teacher.knownTech) {
      if (pupil.knownTech.has(tech)) continue;
      const def = TECH[tech as Tech];
      if (!def) continue;
      if (!def.requires.every(r => pupil.knownTech.has(r))) continue;
      if (only !== undefined && tierOf(tech as Tech) !== only) continue;
      teachable.push(tech as Tech);
    }
    return teachable;
  }

  /**
   * What gets said about a craft over small talk (M15 phase 13b).
   *
   * A recipe is the kind of knowledge that moves by being mentioned - "put the
   * bones in with the water and drop in a hot stone" - so every rung but the
   * greeting may carry one, in each direction, where a technique needs a lesson
   * (`doTeach`, `doAsk`) or a night under one roof (`hearthLesson`). It is the
   * ordinary `teach`, restricted to crafts: the same prerequisites, the same
   * child-cannot-teach rule, the same roll, the same level-zero landing.
   *
   * **Determinism.** `teach` draws once to choose among the candidates and once
   * for the roll, and only when it has a candidate. This draws for crafts only,
   * so a conversation between two people who share no craft takes nothing from
   * the stream, and until the first craft exists every world is untouched.
   * `regardOf(pupil, teacher)` is the pupil's regard for the teacher in [-1, 1].
   *
   * Returns what landed, in the order it did.
   */
  conversationLesson(
    a: Person, b: Person, mode: 'greet' | 'chat' | 'interests' | 'deep', tick: number, rng: RNG,
    regardOf: (pupil: Person, teacher: Person) => number
  ): Tech[] {
    if (mode === 'greet') return [];
    const landed: Tech[] = [];
    const first = this.teach(a, b, regardOf(b, a), tick, rng, 'craft');
    if (first !== null) landed.push(first);
    const second = this.teach(b, a, regardOf(a, b), tick, rng, 'craft');
    if (second !== null) landed.push(second);
    return landed;
  }

  private shareTechBeliefs(teacher: Person, pupil: Person, tech: Tech, tick: number): void {
    for (const recipe of Object.values(RECIPES)) {
      if (recipe.tech !== tech) continue;
      for (const itemId of Object.keys(recipe.output)) {
        const key = 'eat:' + itemId;
        const lesson = teacher.beliefs.get(key);
        if (!lesson) continue;
        pupil.beliefs.learn(key, lesson.value,
          0.25 * (1.5 - pupil.traits.tradition) * lesson.confidence, 'told', tick);
        telemetry.count('belief_told');
      }
    }
    for (const building of Object.values(BUILDINGS)) {
      if (building.requiresTech !== tech || building.shelter <= 0) continue;
      const key = 'warm:' + building.id;
      const lesson = teacher.beliefs.get(key);
      if (!lesson) continue;
      pupil.beliefs.learn(key, lesson.value,
        0.25 * (1.5 - pupil.traits.tradition) * lesson.confidence, 'told', tick);
      telemetry.count('belief_told');
    }
  }

  /**
   * A lesson nobody asked for: the ordinary closeness of growing up under
   * one roof, doing for knowledge what `SocialSystem.hearth` already does
   * for a relationship.
   *
   * M11 phase 9b. Called once a night, per roof, from `Simulation.
   * shareTheHearth` on exactly the sample it already takes of who slept
   * where — the cheapest and highest-yield half of the oral channel this
   * phase adds, because it needs nobody to walk anywhere, ask, or be asked.
   * Deliberately the wisest adult present rather than a random one: a
   * household's knowledge really does concentrate in whoever has lived
   * longest and learned most, and a child under that roof is far likelier
   * to be taught by them than by whichever adult happened to be drawn.
   * `teach` — unchanged, shared, and the reason two lessons never drift
   * apart — decides both whether there is anything to pass on and whether
   * it lands; this only decides whether the attempt happens tonight and who
   * makes it.
   */
  hearthLesson(
    sleepers: readonly Person[],
    rng: RNG,
    tick: number,
    onInsight: (person: Person, text: string, kind: 'idea' | 'gain' | 'setback') => void
  ): void {
    const adults = sleepers.filter(p => !p.isChild);
    const children = sleepers.filter(p => p.isChild);
    if (adults.length === 0 || children.length === 0) return;
    if (!rng.chance(HEARTH_LESSON_CHANCE)) return;

    const canLearn = (teacher: Person, pupil: Person) =>
      [...teacher.knownTech].some(t =>
        TECH[t as Tech] !== undefined &&
        !pupil.knownTech.has(t) &&
        prerequisitesMet(t as Tech, pupil.knownTech));

    // The single wisest adult present with anything a child under the same
    // roof could take in — not every adult in turn. One attempt a night,
    // same as the note describes it: the roof's deepest holder of knowledge
    // tries, once, and either it lands or tonight was not the night.
    let teacher: Person | null = null;
    let pupil: Person | null = null;
    for (const candidate of [...adults].sort((a, b) => b.knownTech.size - a.knownTech.size)) {
      const match = children.find(child => canLearn(candidate, child));
      if (match) { teacher = candidate; pupil = match; break; }
    }
    if (!teacher || !pupil) return;

    // A household is already the warmest relationship in the game — see
    // `Household.renown` and `kin-outrank-strangers` — so a flat, generous
    // regard stands in for `ctx.relationships.opinion` rather than a
    // parameter neither caller of this method has any business threading
    // through from `Simulation`. This is a lesson from growing up beside
    // somebody, not an afternoon deliberately spent on one.
    const taught = this.teach(teacher, pupil, 0.6, tick, rng);
    if (taught === null) return;
    telemetry.count('hearth_taught');
    onInsight(pupil, t('was shown {tech} at the hearth by {name}', {
      tech: techWord(TECH[taught]), name: teacher.name,
    }), 'gain');
  }
}

/** How many living people know each thing. The census an era is read from. */
export function countHolders(people: Person[]): Map<Tech, number> {
  const counts = new Map<Tech, number>();
  for (const tech of TECHS) counts.set(tech, 0);
  for (const person of people) {
    if (!person.alive) continue;
    for (const tech of person.knownTech) {
      const known = tech as Tech;
      if (counts.has(known)) counts.set(known, counts.get(known)! + 1);
    }
  }
  return counts;
}
