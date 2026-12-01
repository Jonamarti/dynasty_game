import { spendLabEnergy } from '../core/BodyEnergyLab.ts';
import { stepThermalLab } from '../core/ThermalLab.ts';
import { torchInHand } from '../core/Torch.ts';
import { boatTileFor } from '../core/Raft.ts';
/**
 * Needs drift upward every tick; critical needs cost health; a body with no
 * health dies. This is the clock that everything else races against — without
 * it there is no reason to forage, trade, steal or move camp.
 */
import type { NeedsConfig } from '../core/Config.ts';
import type { TimeManager } from '../core/TimeManager.ts';
import type { Person } from '../entities/Person.ts';
import type { Building } from '../entities/Building.ts';
import { ITEMS } from '../entities/Item.ts';
import type { SpatialHash } from '../core/SpatialHash.ts';
import type { World } from '../core/World.ts';
import { GARMENT_SLOTS } from '../entities/Equipment.ts';
import { coversShelter, hasRoomFor } from '../ai/Occupancy.ts';
import { bleeding, feverDrain, mendBody, poisonDrain, poisonHunger, poisonThirst } from '../entities/Body.ts';
import { LETHAL_NEEDS } from '../entities/Person.ts';
import { telemetry } from '../core/Telemetry.ts';

/** Exposure wears health down gradually before cold becomes immediately dangerous. */
const COLD_HEALTH_START = 75;
const COLD_HEALTH_PER_POINT = 0.001;
import { warmthFrom } from '../knowledge/Tech.ts';
import { hearthLight } from '../core/Light.ts';
import { malnutrition, MALNUTRITION_HEALTH_CEILING_DROP, MALNUTRITION_RECOVERY_PENALTY } from '../core/Macros.ts';

/**
 * How hard each action works somebody, as a multiplier on thirst.
 *
 * Swinging an axe and lying in a hut are not the same amount of work, and until
 * this existed the simulation said they were. The spread is deliberately modest:
 * these multiply a rate that is already the fastest-climbing need in the game,
 * and a heavy hand here starves people by keeping them at the water.
 *
 * Anything not named sits at 1. That is the honest default — an action nobody
 * has thought about is ordinary effort, not free — and it means a verb added
 * later cannot silently get a discount by being forgotten.
 */
const EXERTION: Record<string, number> = {
  // Hard physical work.
  chop: 1.5,
  build: 1.4,
  dig_mud: 1.4,
  hunt: 1.4,
  haul: 1.35,
  attack: 1.5,
  flee: 1.5,
  // Steady work with the hands.
  craft: 1.1,
  prototype: 1.1,
  inscribe: 1.1,
  forage: 1.1,
  gather: 1.1,
  pick: 1.05,
  // Being somewhere, or thinking about something.
  walk: 1.05,
  goto: 1.05,
  boat: 1.15,
  go_home: 1.05,
  bring_food: 1.05,
  wander: 1.0,
  talk: 0.75,
  romp: 1.05,
  play_with_baby: 1.0,
  court: 0.75,
  teach: 0.75,
  nurse: 1.25,
  discuss: 0.75,
  ponder: 0.65,
  read: 0.65,
  // At rest. A sleeper still gets thirsty, just slowly.
  shelter: 0.55,
  rest: 0.5,
  sleep: 0.4,
};

/**
 * The multiplier for an action, defaulting to ordinary effort.
 *
 * Exported for `core/Macros.ts` (M11 phase 8c), which folds the same reading
 * into a person's macro target instead of writing a second table that would
 * inevitably drift from this one.
 */
export function exertionOf(action: string): number {
  return EXERTION[action] ?? 1;
}

/**
 * What thirst rises by in one tick for somebody doing `action` at `temperature`.
 * One definition for the needs clock, for `RateWatch` (which measures relief against
 * this drift) and for the compact intake (which applies relief in proportion to it):
 * three copies of the arithmetic would drift apart and bias the ratio between them.
 * The expression is the one `update` always had, operation for operation.
 */
export function thirstDriftPerTick(cfg: NeedsConfig, action: string, temperature: number): number {
  const heat = Math.max(0, temperature);
  return cfg.thirstRate * exertionOf(action) * (1 + heat * (cfg.heatThirst - 1));
}

/**
 * Per-person readings the needs clock cannot make for itself, because they
 * depend on who else is alive (M15 phase 20). Optional so a test that drives
 * `update` by hand keeps the plain rates.
 */
export interface NeedsHooks {
  peopleHash?: SpatialHash<Person>;
  /** A multiplier on the hunger rate: 1.5 for a woman with milk. */
  hungerFactor?: (person: Person) => number;
  /** A baby that cannot walk yet: never tired, lonely only when put down. */
  babyInArms?: (person: Person) => boolean;
}

/** Cold shed per unit of positive temperature, relative to chill's weight of 1. */
const AMBIENT_WARMING = 2;

export class NeedsSystem {
  constructor(private readonly config: NeedsConfig, private readonly world?: World) {}

  /**
   * Best shelter covering this person, 0-1.
   *
   * A linear scan over buildings rather than a spatial query: a camp has a
   * handful of structures, not thousands, and a scan of five is cheaper than a
   * hash lookup. Revisit if settlements ever grow into towns.
   */
  private shelterAt(person: Person, buildings: Building[], peopleHash?: SpatialHash<Person>): number {
    let best = 0;
    for (const building of buildings) {
      // M11 phase 11b: a ruin keeps neither wind nor cold out. `ruined` is
      // false for anything `Building.durability` was never set on, so an
      // ordinary hut with no sabotage in its history is unaffected.
      if (!building.complete || building.ruined || building.def.shelter <= best) continue;
      // Warmth and admission agree: passing beside a covered lean-to is
      // not sleeping beneath it, while a windbreak retains its wider margin.
      if (coversShelter(building, person) &&
        (!peopleHash || (building.def.places !== undefined &&
          hasRoomFor(building, person, peopleHash)))) best = building.def.shelter;
    }
    return best;
  }

  update(
    people: Person[],
    time: TimeManager,
    buildings: Building[] = [],
    buildingHash?: SpatialHash<Building>,
    hooks: NeedsHooks = {}
  ): void {
    const cfg = this.config;
    // Cold bites at night and in winter; in high summer people warm back up.
    const chill = Math.max(0, -time.temperature);
    // Owner report: cold shot up in winter but would not come back down once the
    // weather turned mild. Warming used to be weighted 0.5 against chill's 1.0,
    // so a mild day (temperature ~0.2) shed cold five times slower than a cold
    // night gained it, and the meter ratcheted upward through autumn and spring.
    // Recovery is deliberately faster than the rise: a body sheds a chill in a
    // warm afternoon far quicker than it picks one up.
    const warming = Math.max(0, time.temperature) * AMBIENT_WARMING;
    // The same reading with the sign the other way — what makes you cold in
    // February is what makes you thirsty in July — is `thirstDriftPerTick`.

    for (const person of people) {
      if (!person.alive) continue;

      const hungerFactor = hooks.hungerFactor?.(person) ?? 1;
      person.needs.hunger = Math.min(100, person.needs.hunger + cfg.hungerRate * hungerFactor);
      const baby = hooks.babyInArms?.(person) ?? false;
      // Water is physically taxing regardless of what the person was doing
      // when they entered it. Key this from position so a routed forage or a
      // stationary swimmer cannot bypass the drowning clock by keeping a
      // different action label.
      if (this.world && boatTileFor(person, this.world, person.x, person.y)) {
        person.aboardRaft = true;
        person.aboardBoat ??= this.world.isBoatTile(person.x, person.y) ? 'raft' : 'logboat';
      } else {
        delete person.aboardRaft;
        delete person.aboardBoat;
      }
      const swimming = !!this.world?.isWater(person.x, person.y) && !this.world.isWadeTile(person.x, person.y) &&
        !boatTileFor(person, this.world, person.x, person.y);

      // Thirst is the one need that answers to what you are *doing*.
      //
      // It used to be a flat rate: a person asleep in a hut in February drank at
      // exactly the rate of one felling a tree in July, and the owner reported
      // the consequence — people forever breaking off to go to the water. A flat
      // rate cannot be tuned out of that, because the only lever it offers moves
      // the sleeper and the woodcutter together.
      //
      // Hunger is deliberately left flat. This world's food economy is its most
      // fragile part and only drinking was reported; giving hunger the same
      // treatment would have put a second, larger change in the same measurement.
      const exertion = exertionOf(person.action);
      const thirstRate = thirstDriftPerTick(cfg, person.action, time.temperature);
      person.needs.thirst = Math.min(100, person.needs.thirst + thirstRate);

      // M11 phase 8c: the same reading, folded into today's ledger for
      // `decayMacroTarget` to average — see `core/Macros.ts`.
      person.exertionToday.total += exertion;
      person.exertionToday.ticks++;

      // Resting and sleeping are handled by the action system, which restores
      // fatigue directly; everything else tires you.
      // M15 phase 20: a baby does not get tired (owner, 2026-09-30). It
      // sleeps where it is laid or held, and a fatigue it can do nothing
      // about only ever showed up as a baby in a black mood.
      if (baby) {
        person.needs.fatigue = 0;
      } else if (swimming || (person.action !== 'rest' && person.action !== 'sleep')) {
        person.needs.fatigue = Math.min(100, person.needs.fatigue + cfg.fatigueRate * (swimming ? 3 : 1));
      }

      // Shelter is the first real answer to winter. Standing inside a finished
      // building blunts the chill and, in a good hut, reverses it — which is
      // what makes building one the difference between a band that survives a
      // winter and a band that does not.
      // A worn layer and a burning torch travel with the body. Firemaking
      // knowledge and unlit fuel do not: a fixed hearth warms only nearby.
      const carried = warmthFrom(person);
      const coldBefore = person.needs.cold;
      const buildingShelter = this.shelterAt(person, buildings, hooks.peopleHash);
      const shelter = Math.max(carried, buildingShelter);
      let hearth = 0;
      if (buildingHash) {
        for (const fire of buildingHash.queryRadius(person.x, person.y, 3, [])) {
          if (hearthLight(fire) !== null &&
              Math.hypot(fire.x + 0.5 - person.x, fire.y + 0.5 - person.y) <= 3) {
            hearth = 0.35;
            telemetry.count('hearth_warm_samples');
            if (person.needs.cold > 0 &&
                (person.action === 'shelter' || person.action === 'rest' || person.action === 'sleep')) {
              person.beliefs.learn('warm:hearth', 0.35, 0.25, 'own', time.tick);
              telemetry.count('hearth_warm_learned');
            }
            break;
          }
        }
      }
      // Wading leaves a body wet for a while after leaving the water. It adds
      // chill until dry, while a nearby hearth shortens the wet spell fourfold.
      // Staying in the shallows refreshes the timer each tick.
      if (this.world?.isWadeTile(person.x, person.y)) {
        person.wet = Math.max(person.wet ?? 0, this.world.wetTicks);
      } else if ((person.wet ?? 0) > 0) {
        person.wet = Math.max(0, person.wet - (hearth > 0 ? 4 : 1));
      }
      const effectiveShelter = Math.max(shelter, hearth);
      const wetChill = person.wet > 0 ? 1 : 0;
      const effectiveChill = (chill * (swimming ? 3 : 1) + wetChill) * (1 - effectiveShelter);
      const effectiveWarming = warming + effectiveShelter * 0.8;
      person.needs.cold = Math.max(
        0,
        Math.min(
          100,
          person.needs.cold + effectiveChill * cfg.coldRate - effectiveWarming * cfg.coldRate
        )
      );
      // Experimental only. Remove the torch term from the measured personal
      // insulation; a real lit torch and the current hearth reading provide heat.
      // No new fire/fuel rules, no additional thirst or appetite charge.
      const torch = cfg.coldRate > 0 && torchInHand(person) ? 0.2 : 0;
      const garmentInsulation = Math.max(0, Math.min(1, 1 - (1 - carried) / (1 - torch)));
      const thermal = cfg.coldRate > 0 ? stepThermalLab(person, {
        temperature: time.temperature, insulation: Math.max(garmentInsulation, buildingShelter),
        heat: Math.max(torch, hearth), wet: person.wet > 0, swimming,
      }, hungerFactor) : null;
      if (thermal) person.needs.cold = thermal.coldNeed;
      const reserveDamage = spendLabEnergy(person, hungerFactor, thermal?.extraMultiplier ?? 0);
      // M15 phase 14c: a person learns a garment's warmth from its marginal
      // effect on their own exposure. Compare the same body with that layer
      // omitted, after fixed shelter and hearth are applied; the layer can
      // teach by preventing a rise, so a falling cold meter is not required.
      const coldExposure = chill * (swimming ? 3 : 1) + wetChill;
      if (coldBefore > 0 && coldExposure > 0 && cfg.coldRate > 0) {
        for (const slot of GARMENT_SLOTS) {
          const worn = person.equipment[slot];
          const garment = worn ? ITEMS[worn.item]?.garment : undefined;
          if (!worn || !garment || garment.slot !== slot || person.inventory.count(worn.item) < 1) continue;
          const withoutGarment = warmthFrom(person, worn.item);
          const baselineShelter = Math.max(withoutGarment, buildingShelter, hearth);
          const marginalWarmth = effectiveShelter - baselineShelter;
          if (marginalWarmth > 0) {
            person.beliefs.learn('warm:' + worn.item, marginalWarmth, 0.2, 'own', time.tick);
          }
        }
      }
      if (hearth > 0 && coldBefore > 0) {
        telemetry.count('hearth_cold_samples');
        if (person.needs.cold < coldBefore) telemetry.count('hearth_cold_relieved');
      }

      // Loneliness only climbs while nobody is being talked to; conversation
      // itself is what brings it down, in SocialSystem.converse.
      //
      // M15 phase 20: a baby is lonely only when it is put down — on the
      // ground, in a hut — and nobody is holding it (owner, 2026-09-30). In
      // arms, being held is its company. Play (`romp`) answers the rest.
      if (baby && person.carriedBy !== null) {
        person.needs.company = Math.max(0, person.needs.company - cfg.companyRate);
      } else {
        person.needs.company = Math.min(100, person.needs.company + cfg.companyRate);
      }

      // M15 phase 21b: a deep torso wound nobody has dressed bleeds, whatever
      // else is going on. It is time-limited — the wound mends below — and a
      // bleeding person does not recover, so it cannot be waited out for free.
      const bleed = bleeding(person.body);
      if (bleed > 0) {
        person.health -= bleed;
        telemetry.count('bleeding_ticks');
        if (person.health <= 0) {
          person.die('bleeding');
          telemetry.count('death_bleeding');
          continue;
        }
      }

      // M15 phase 21c: a fever from an infected wound burns health by grade
      // and, like a bleed, stops recovery. It ends when the wound turns or is
      // tended (`Body.woundsDaily`, `Body.dress`), so it cannot go on for ever.
      const fever = person.conditions.length > 0 ? feverDrain(person.conditions) : 0;
      if (fever > 0) {
        person.health -= fever;
        telemetry.count('fever_ticks');
        if (person.health <= 0) {
          person.die('infection');
          telemetry.count('death_infection');
          continue;
        }
      }

      // Phase 22: a bad meal empties the body faster than it can be filled, and
      // a severe one costs health besides. Both end when its days run out
      // (`Body.poisonDaily`), so neither can go on for ever.
      if (person.conditions.length > 0) {
        person.needs.thirst = Math.min(100, person.needs.thirst + poisonThirst(person.conditions));
        person.needs.hunger = Math.min(100, person.needs.hunger + poisonHunger(person.conditions));
        const drain = poisonDrain(person.conditions);
        if (drain > 0) {
          person.health -= drain;
          telemetry.count('poison_ticks');
          if (person.health <= 0) {
            person.die('poisoning');
            telemetry.count('death_poisoning');
            continue;
          }
        }
      }

      // Hunger and thirst still deal their sharp critical damage. Exposure is
      // deliberately a slower slope: it starts at 75, leaving time to seek a
      // roof, fire, or clothing instead of losing health only at the lethal
      // need threshold.
      const coldDamage = Math.max(0, (thermal?.coreDebt ?? person.needs.cold) - COLD_HEALTH_START) * COLD_HEALTH_PER_POINT;
      if (coldDamage > 0) {
        person.health -= coldDamage;
        telemetry.count('cold_damage_ticks');
        telemetry.count('cold_damage_sum', coldDamage);
        if (person.health <= 0) {
          person.die('exposure');
          telemetry.count('death_exposure');
          continue;
        }
      }

      let criticalCount = 0;
      for (const need of LETHAL_NEEDS) {
        if (need !== 'cold' && !(need === 'hunger' && reserveDamage !== null) && person.needs[need] >= cfg.criticalThreshold) criticalCount++;
      }

      if (criticalCount > 0 || (reserveDamage ?? 0) > 0) {
        person.health -= cfg.criticalDamage * criticalCount + (reserveDamage ?? 0);
        if (person.health <= 0) {
          // Name the cause after the worst *lethal* need, so a corpse is never
          // reported as having died of loneliness.
          let cause = 'starvation';
          let worstValue = -1;
          for (const need of LETHAL_NEEDS) {
            if (person.needs[need] > worstValue) {
              worstValue = person.needs[need];
              cause = need === 'hunger' ? 'starvation'
                : need === 'thirst' ? 'dehydration'
                : 'exposure';
            }
          }
          // In the experimental arm name a damaging need, not a high but harmless appetite.
          if (reserveDamage !== null) cause = reserveDamage > 0 && reserveDamage >= cfg.criticalDamage * criticalCount
            ? 'starvation' : 'dehydration';
          person.die(cause);
          telemetry.count(`death_${cause}`);
        }
      } else {
        // M11 phase 8d. Malnutrition is degradation, not a fourth lethal
        // need — it never drags health down on its own, only caps how high
        // recovery can climb and slows the climb getting there. Someone
        // already above the ceiling (imbalance arrived after good health, not
        // before it) is left alone rather than pulled down, on the same
        // principle: this is a ceiling, not a drain.
        mendBody(person.body);
        const severity = malnutrition(person);
        const ceiling = 100 - severity * MALNUTRITION_HEALTH_CEILING_DROP;
        if (person.health < ceiling && bleed === 0 && fever === 0) {
          const recovery = cfg.recoveryRate * (1 - severity * MALNUTRITION_RECOVERY_PENALTY);
          person.health = Math.min(ceiling, person.health + recovery);
        }
        telemetry.count('malnutrition_sum', severity);
        telemetry.count('malnutrition_samples');
      }
    }
  }
}
