/**
 * The State, as the band builds it — M15 phase 38b (M14 phase 20b).
 *
 * The plan's nodes in historical order, each with its effect: the temple
 * store (`redistribution`), the written ledger (`accounting`), the levy
 * (`taxation`), the written law (`law_code`), the paid soldier
 * (`standing_army`) and the crown that passes to a son (`kingship`). And,
 * after them, the one thing the plan says a civilisation is: a derived
 * field, never stored, which the game never makes anybody reach.
 *
 * **Everything here hangs off the chief's own head.** A State is the chief
 * knowing how to run one: `templeOf` asks whether *this* chief understands
 * redistribution, exactly as `chiefTermDays` asks whether they understand
 * chiefdom. A band whose chief dies and is replaced by somebody who never
 * learned it loses its temple the same day, with no bookkeeping anywhere to
 * take it away — the conceit `Tech.ts` opens with, one level up.
 *
 * Pure functions and constants. Draws nothing.
 */
import type { Building } from '../entities/Building.ts';
import type { Household } from '../entities/Household.ts';
import type { Person } from '../entities/Person.ts';
import { techPower } from '../knowledge/Tech.ts';
import { moduleEnabled, type ModuleId } from '../core/SimulationModules.ts';
import { isLarder } from './Feast.ts';

/**
 * How many tiles nearer a temple store counts as being, when somebody with
 * surplus food chooses where to put it — `Brain`'s `store` ranking is
 * distance, and this is a pull against it, the same currency as
 * `HOARD_PULL`'s pull toward one's own home.
 *
 * Larger than `HOARD_PULL` (8) at full loyalty and full knowledge, so that a
 * loyal household of a chief who has worked redistribution out walks its
 * surplus past its own door to the temple; smaller at low loyalty, so the
 * greedy and the disaffected still hoard at home. That split is what makes
 * the temple an institution people choose rather than a rule.
 */
export const TEMPLE_PULL = 16;

/**
 * The band's temple store, or null: the chief's largest granary, once the
 * chief understands redistribution.
 *
 * A granary rather than any larder because the plan names one ("the
 * temple-store … `granary` built"), and because it is the one store whose
 * keeping (`preserves`) makes gathering a band's surplus into it worth more
 * than leaving it in the huts. Largest by capacity, ties by id, so the same
 * band always names the same building.
 */
export function templeOf(chief: Person | null | undefined, bandId: number, buildings: readonly Building[]): Building | null {
  if (!chief || chief.bandId !== bandId || techPower(chief, 'redistribution') <= 0) return null;
  let temple: Building | null = null;
  for (const building of buildings) {
    if (building.ownerBandId !== bandId || building.def.id !== 'granary' || !isLarder(building)) continue;
    if (!temple || building.def.storage > temple.def.storage ||
      (building.def.storage === temple.def.storage && building.id < temple.id)) {
      temple = building;
    }
  }
  return temple;
}

/**
 * How strongly `person` is drawn to put their surplus in the temple rather
 * than wherever is nearest, in `TEMPLE_PULL` tiles. Read off the person's own
 * loyalty and the chief's grasp of the idea: the temple is the chief's office,
 * and a half-worked-out office draws half as many.
 */
export function templePull(person: Person, chief: Person): number {
  return TEMPLE_PULL * techPower(chief, 'redistribution') * (0.25 + person.traits.loyalty);
}

/**
 * Renown a household gains for each unit of food it is recorded as having
 * given the temple — M15 phase 38b, `accounting`.
 *
 * Small per unit, because a household storing its harvest gives hundreds of
 * units a year, and renown is read only against the band's own average
 * (`averageRenown`): what this buys is the giving household standing above
 * the hoarding one, not a large number. Half a point a unit, so a basket of
 * a dozen is worth about what a gift is (`DEED_WEIGHT.gift`, 8, at most).
 */
export const CONTRIBUTION_RENOWN = 0.5;

/**
 * Writes a contribution to the temple into the ledger, if the chief keeps
 * one: the household is credited with it (`Household.contributed`) and gains
 * renown for it. Without `accounting` a gift to the temple is just food in a
 * granary — nobody remembers whose it was. Returns whether it was written.
 */
export function recordContribution(household: Household | null, food: number, chief: Person | null | undefined): boolean {
  if (!household || !chief || food <= 0) return false;
  const power = techPower(chief, 'accounting');
  if (power <= 0) return false;
  household.contributed += food;
  household.renown += food * CONTRIBUTION_RENOWN * power;
  return true;
}

/** Whether `chief` writes down what they hear: debts and dockets kept until settled. */
export function keepsAccounts(chief: Person | null | undefined): boolean {
  return !!chief && techPower(chief, 'accounting') > 0;
}

/**
 * The shares a government can set — M15 phase 38b, `taxation`. Zero
 * included, by the plan's wording: a chief who knows how to tax is not made
 * to. Steps rather than a slider because a levy is a custom people can name.
 */
export const TAX_RATES = [0, 0.05, 0.1, 0.2, 0.3] as const;

/** Days a household is left between two levies. */
export const LEVY_EVERY_DAYS = 5;

/**
 * Opinion a taxed adult loses of the chief per levy, at a share of 1 and an
 * ordinary temper: `rate × TAX_RESENTMENT × (0.5 + greed)`. At the heaviest
 * share (0.3) a greedy household loses about ten points a levy, which is what
 * lets a heavy tax feed `considerRebellion` (M6b phase 6) — and at 5% about
 * one and a half, which the ordinary warmth of a band absorbs.
 */
export const TAX_RESENTMENT = 30;

/**
 * The share an NPC chief who knows taxation sets: their greed, read onto the
 * steps. A generous chief taxes lightly or not at all; a greedy one at the
 * heaviest share. The player's chief is never chosen for — `Simulation.setTaxRate`.
 */
export function npcTaxRate(chief: Person): number {
  const index = Math.max(0, Math.min(TAX_RATES.length - 1, Math.round(chief.traits.greed * (TAX_RATES.length - 1))));
  return TAX_RATES[index]!;
}

/**
 * What a household owes at one levy: its share of the food at home, less —
 * when the chief keeps accounts — what it is written down as having given
 * the temple freely since the last levy. The ledger is what makes paying in
 * before you are asked worth anything.
 */
export function dueFrom(foodAtHome: number, rate: number, givenSince: number, written: boolean): number {
  return Math.max(0, Math.floor(foodAtHome * rate) - (written ? givenSince : 0));
}

/** Opinion one taxed adult loses of the chief at one levy. */
export function taxResentment(rate: number, taxed: Person): number {
  return rate * TAX_RESENTMENT * (0.5 + taxed.traits.greed);
}

/**
 * How many soldiers a band keeps for every so many members, at most — M15
 * phase 38b, `standing_army`. One in six: a soldier who does not forage is a
 * mouth the rest must fill, and Akkad's 5,400 were a sliver of the kingdom.
 */
export const MEMBERS_PER_SOLDIER = 6;

/**
 * Portions the temple must hold for each soldier it keeps, the new one
 * included, before the chief will take another into its pay. A soldier is
 * fed from the temple; a temple that cannot feed one does not raise one.
 */
export const SOLDIER_UPKEEP = 12;

/** Whether `chief` can keep another soldier on the temple `temple` holds. */
export function mayKeepSoldier(chief: Person, templeFood: number, soldiers: number, members: number): boolean {
  return techPower(chief, 'standing_army') > 0 &&
    soldiers < Math.floor(members / MEMBERS_PER_SOLDIER) &&
    templeFood >= SOLDIER_UPKEEP * (soldiers + 1);
}

/**
 * How much more a soldier wants to drill than anybody else, as a multiple of
 * `spar`'s ordinary score. Drill is the soldier's work, the way patrolling is
 * a guard's.
 */
export const SOLDIER_DRILL = 2.5;

/** How many tiles nearer the temple counts as for a soldier looking for food. */
export const SOLDIER_RATION_PULL = 20;

/**
 * How much a soldier the temple can feed still wants to forage, pick or hunt
 * for themselves, as a multiple of the ordinary score. Not zero: a soldier
 * far from the temple with a bush in reach still eats from it.
 */
export const SOLDIER_FORAGE = 0.25;

/**
 * Whether a chief reigns for life — M15 phase 38b, `kingship`. Read off the
 * chief's own head like everything here: a king who never learned it is a
 * chief whose term runs out.
 */
export function reignsForLife(chief: Person, disabledModules?: readonly ModuleId[]): boolean {
  return moduleEnabled('royalLeadership', disabledModules) && techPower(chief, 'kingship') > 0;
}

/**
 * Who inherits a late king's office, or null to fall back to the band's
 * choice: the head of the king's household, if somebody else now heads it
 * and is an adult free member of the band; otherwise the king's eldest adult
 * child in the band, ties by id. Nobody outside the band inherits it — a son
 * married away has another people's chief.
 */
export function heirOf(
  late: Person, members: readonly Person[], households: ReadonlyMap<number, Household>,
): Person | null {
  const eligible = (p: Person | undefined): p is Person =>
    !!p && p.alive && p.id !== late.id && !p.isChild && p.captiveOf === null && p.bandId === late.bandId;
  const household = late.householdId === null ? null : households.get(late.householdId) ?? null;
  if (household) {
    const head = members.find(m => m.id === household.headId);
    if (eligible(head)) return head;
  }
  const children = members.filter(m => late.childIds.includes(m.id) && eligible(m))
    .sort((a, b) => b.age - a.age || a.id - b.id);
  return children[0] ?? null;
}

/**
 * What a people must know between them to be called a civilisation — M15
 * phase 38c, M14 phase 20c's list. Food that is grown, records that are
 * kept, work that is divided, a levy, an army and a crown.
 */
export const CIVILISATION_NEEDS = [
  'farming', 'writing', 'division_of_labour', 'taxation', 'standing_army', 'kingship',
] as const;

/**
 * Which of `CIVILISATION_NEEDS` a band is still without, given its adults
 * and its chief. **Derived, never stored**, like the rebellion: a band is a
 * civilisation on the day its living adults hold every one of the six
 * between them and its chief reigns as a king, and stops being one the day
 * either is no longer true. Nothing in the game makes anybody reach it — the
 * owner's rule that the player is free to play as they like. An empty list
 * means it is one.
 */
export function civilisationLacks(adults: readonly Person[], chief: Person | null | undefined,
  disabledModules?: readonly ModuleId[]): string[] {
  const lacks: string[] = CIVILISATION_NEEDS.filter(tech => !adults.some(p => techPower(p, tech) > 0));
  if (!chief || !reignsForLife(chief, disabledModules)) {
    if (!lacks.includes('kingship')) lacks.push('kingship');
  }
  return lacks;
}

/**
 * Whether a chief is a government — M15 phase 39a: somebody who rules by a
 * written law or wears a crown. Only a government can declare a war or a
 * peace, or take a people as tributary (the plan: "a formal state that only a
 * government can set").
 */
export function governs(chief: Person | null | undefined, disabledModules?: readonly ModuleId[]): boolean {
  return !!chief && (techPower(chief, 'law_code') > 0 || reignsForLife(chief, disabledModules));
}

/**
 * How badly two peoples must stand before a government with the stomach for
 * it declares war. Past `RAID_HOSTILITY` (-30), so a declared war is a grudge
 * carried further than a raid, and short of `RAID_FURY` (-70).
 */
export const WAR_STANDING = -40;

/** The aggression a chief needs to declare a war, and below which they will seek a peace. */
export const WAR_NERVE = 0.5;

/** Days a war runs before either side will hear of peace. */
export const WAR_MIN_DAYS = 10;

/** Standing two peoples at war must have recovered to before peace is made on standing alone. */
export const PEACE_STANDING = -15;

/** Standing above which two governments, on good terms already, swear a peace. */
export const TREATY_STANDING = 30;

/** What breaking a sworn peace costs the two peoples' standing, once. */
export const PEACE_BROKEN_STANDING = 20;

/**
 * What each witness of a broken peace thinks the less of the breaker's chief:
 * the chief swore for the band, and the band's man broke it.
 */
export const PEACE_BROKEN_REGARD = 12;

/** The deeds that break a sworn peace when one people does them to the other. */
export const BREAKS_PEACE = new Set(['theft', 'assault', 'murder', 'sabotage', 'abduction', 'threaten']);

/**
 * Whether a government's chief accepts a peace offered: one without the
 * stomach for war does, and so does any once the two peoples stand no worse
 * than `PEACE_STANDING`.
 */
export function acceptsPeace(chief: Person, standing: number): boolean {
  return chief.traits.aggression < 0.7 || standing >= PEACE_STANDING;
}

/**
 * A people's strength in a war, as its chief reckons it: grown members, and
 * soldiers counted twice — M15 phase 39d. Deterministic and crude on
 * purpose; who is stronger is what decides a submission, not by how much.
 */
export function strengthOf(adults: readonly Person[]): number {
  return adults.reduce((sum, p) => sum + (p.job === 'soldier' ? 2 : 1), 0);
}

/**
 * How many times stronger the enemy must be before a chief at war submits
 * and pays tribute rather than fight on — M15 phase 39d. The plan: "a
 * defeated band pays tribute instead of disappearing".
 */
export const SUBMIT_RATIO = 1.5;

/** The aggression above which a chief would sooner be destroyed than pay. */
export const DEFIANT = 0.8;

/** Whether a chief at war since `since` submits to an enemy of strength `theirs`. */
export function submits(chief: Person, ours: number, theirs: number, warDays: number): boolean {
  return warDays >= WAR_MIN_DAYS && chief.traits.aggression < DEFIANT && theirs >= ours * SUBMIT_RATIO;
}

/**
 * Whether a tributary has outgrown its overlord enough to stop paying: as
 * strong again as the overlord, with a chief who has the nerve for the war
 * that follows. Throwing off the yoke is a declaration of war.
 */
export function throwsOff(chief: Person, ours: number, theirs: number): boolean {
  return chief.traits.aggression >= WAR_NERVE && ours >= theirs;
}

/** Days between two tributes. */
export const TRIBUTE_EVERY_DAYS = 5;

/** The share of what the tributary holds that each tribute carries off. */
export const TRIBUTE_SHARE = 0.15;

/**
 * Authority a king has over the people of a band that pays him tribute —
 * M15 phase 39d. Below a chief's own 0.45 over their own band: the king is
 * the tributary's master, not its chief, and its own chief still stands
 * between him and its people.
 */
export const OVERLORD_AUTHORITY = 0.25;

/**
 * How many plotters a conspiracy against a king needs before it moves —
 * M15 phase 39c. Three: one malcontent is a grumble and two a quarrel, and
 * the same quorum `considerRebellion` asks of voices against a chief.
 */
export const COUP_QUORUM = 3;

/** Days a band is left between two reckonings of a plot against its king. */
export const COUP_INTERVAL = 6;

/**
 * Who stands by a king when the plot moves: the soldiers the temple feeds,
 * and the grown members of the king's own house — none of them in the plot.
 * A king's guard is what makes a coup something more than a vote.
 */
export function loyalistsOf(king: Person, members: readonly Person[], plotters: ReadonlySet<number>): Person[] {
  return members.filter(m => m.id !== king.id && !m.isChild && m.captiveOf === null && !plotters.has(m.id) &&
    (m.job === 'soldier' || (king.householdId !== null && m.householdId === king.householdId)));
}

/** A side's strength in a coup: the king fights too. */
export function fightOf(people: readonly Person[]): number {
  return people.reduce((sum, p) => sum + p.skillFactor('fight'), 0);
}

/**
 * How badly a serf must think of whoever orders them before they refuse to
 * their face — M15 phase 39b, slavery's refusal. Against the captive's rule
 * that a captive has no standing to refuse, a serf with a temper and a
 * grudge this deep refuses anyway, and is not rolled for it.
 */
export const SERF_REFUSES_AT = -40;

/** The aggression a serf needs to refuse rather than bend. */
export const SERF_TEMPER = 0.6;

/** Whether a serf refuses an order from `leader` outright. Deterministic. */
export function serfRefuses(serf: Person, opinionOfLeader: number): boolean {
  return serf.serfOf !== null && serf.traits.aggression >= SERF_TEMPER && opinionOfLeader <= SERF_REFUSES_AT;
}

/**
 * How many serfs of one band, all trusting each other, rise together —
 * M15 phase 39b, slavery's rebellion. Three, the plot's own quorum.
 */
export const SERF_REVOLT_QUORUM = 3;
