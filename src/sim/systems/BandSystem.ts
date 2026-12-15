/**
 * The band as something that acts, rather than a colour on a sprite.
 *
 * Three jobs, run once per in-game day:
 *
 *  1. **Choosing a chief.** Whoever the band collectively thinks most of, with
 *    age and headship counting for something. Nobody votes; an incumbent holds
 *    a term so ordinary relationship noise cannot change the office every day,
 *    then the position returns to whoever holds it in everyone's regard.
 *  2. **Deciding to build.** Until now only the player could place a site, so a
 *    band with fifteen people and one hut simply froze every winter and nobody
 *    ever did anything about it. A chief who can see their people are cold marks
 *    out another hut.
 *  3. **Exile.** A person whose deeds have turned their whole band against them
 *    is cast out. This is the mechanism that makes norms bite: theft in a strict
 *    band gets you driven into the wilderness, and theft in a tolerant one does
 *    not, without either outcome being written as a rule.
 */
import type { Person } from '../entities/Person.ts';
import type { Household } from '../entities/Household.ts';
import type { Band } from '../core/Simulation.ts';
import type { Building } from '../entities/Building.ts';
import type { World } from '../core/World.ts';
import type { JobId } from '../entities/Job.ts';
import type { RelationshipGraph } from './../social/Relationships.ts';
import type { RNG } from '../core/RNG.ts';
import type { SpatialHash } from '../core/SpatialHash.ts';
import { planBuildings } from './BandConstructionPlanner.ts';
import { considerBandRelocation, considerBandComarcaMigration } from './BandMigration.ts';
import { considerBandExile, considerBandAdoption } from './BandMembership.ts';
import { assignBandJobs } from './BandJobAssignment.ts';
import type { ModuleId } from '../core/SimulationModules.ts';
import { considerOrganizedRaid } from './BandOrganizedRaids.ts';
import { directBandWork } from './BandWorkDirection.ts';
import { fitForOrders, fitToTravel } from './BandOrderEligibility.ts';
import { payTribute, levyTaxes } from './BandPoliticalDues.ts';
import { selectBandChief, bandStandingScore } from './BandLeadership.ts';
import { considerPoliticalCoup, considerPoliticalRebellion } from './BandPoliticalLeadership.ts';
import { considerDiplomaticStance, considerDiplomaticSubmission, considerTerritorialRelations } from './BandDiplomacy.ts';
import type { BandRelations } from '../social/BandRelations.ts';
import type { Sightings } from '../social/Fear.ts';
import type { JourneyPoint } from '../world/Transport.ts';
import { TERRITORY_RADIUS, markBandTerritory } from './BandTerritory.ts';
import type { ResourceNode } from '../entities/ResourceNode.ts';
import type { MotivationConfig, CarryConfig } from '../core/Config.ts';
import type { ComarcaMigrationContext } from '../world/ComarcaMigration.ts';



/** Keep the existing public radius import path for readers. */
export { TERRITORY_RADIUS } from './BandTerritory.ts';

/** Days between a band considering new construction. */
const PLANNING_INTERVAL = 3;


export interface BandContext {
  /** Startup-only laboratory policy; absence preserves the full profile. */
  disabledModules?: readonly ModuleId[];
  relationships: RelationshipGraph;
  /** Priced authority, shared with ordinary orders, for chief assent. */
  authority: (leader: Person, listener: Person, action: string) => number;
  rng: RNG;
  day: number;
  tick: number;
  motivation: MotivationConfig;
  buildings: Building[];
  /** Places a site; returns null if it will not fit. */
  place: (defId: string, x: number, y: number, bandId: number, sponsorId?: number | null) => Building | null;
  /** Terrain readers used only by the canal proposal; headless policy fixtures may omit them. */
  world?: World;
  buildingHash?: SpatialHash<Building>;
  freshShoreHash?: SpatialHash<{ x: number; y: number }>;
  /** Called when someone is cast out, so the world can resettle them. */
  onExile: (person: Person, band: Band, factionSize: number) => void;
  /** Called when a band takes in a wandering outcast. */
  onAdopt: (person: Person, band: Band) => void;
  /** For `considerAdoption`'s and `considerTerritory`'s proximity queries — never scan the population for it. */
  peopleHash: SpatialHash<Person>;
  /** For `considerTerritory`'s and `considerRaid`'s reading of how two bands currently stand. */
  bandRelations: BandRelations;
  /**
   * Whether two points are on the same landmass.
   *
   * `considerRaid`'s only reason to ask anything of the world: an order aimed
   * at a building never checks walkability — `Simulation.order`'s building
   * branch returns the moment it has a target — so a party sent across water
   * would walk to the shore and abandon with `cannot_reach`, once each, every
   * time. The scorer asks `World.sameRegion` before every long walk it plans
   * for the same reason.
   */
  sameRegion: (ax: number, ay: number, bx: number, by: number) => boolean;
  /** The marked band owning a resource cell, if any. */
  territoryOwnerAt: (x: number, y: number) => number | null;
  /** Removes an abandoned site from the world. */
  abandonSite: (building: Building) => void;
  /** Issues an order subject to a compliance roll. Returns whether it stuck. */
  command: (leader: Person, subordinate: Person, action: string,
    target: { buildingId?: number; nodeId?: number; itemId?: string; count?: number },
    options?: { consentOnly?: boolean }) => boolean;
  /** A remote raid destination must already be known to this person. */
  knownRaidDestination?: (actor: Person, victimBandId: number) => JourneyPoint | null;
  /** Queues a party for root-level dispatch after this simulation step. */
  queueRemoteRaid?: (request: { leaderId: number; partyIds: number[]; victimBandId: number; destination: JourneyPoint; plunder: boolean }) => boolean;
  /** Each band's temple store today, M15 phase 38b. */
  templeOf: (bandId: number) => Building | null;
  /** Anybody, living or dead, by id — a late king's house and children, M15 phase 38b. */
  personById: (id: number) => Person | undefined;
  /** A government declares a war or a peace, M15 phase 39a. See `Simulation.declare`. */
  declare: (chief: Person, otherBandId: number, kind: 'war' | 'peace') => boolean;
  /** A chief at war submits to the enemy as its tributary, M15 phase 39d. See `Simulation.submit`. */
  submit: (chief: Person, overlordBandId: number) => boolean;
  /** Where a band's tribute is carried: its temple, or its largest larder. M15 phase 39d. */
  tributeStoreOf: (bandId: number) => Building | null;
  /** Assigns a job, subject to the same roll `command` uses. */
  assignJob: (leader: Person, subordinate: Person, job: JobId | null) => boolean;
  /** Moves someone out of their band of their own accord, not by exile. */
  leaveBand: (person: Person) => void;
  /** A story beat worth a floater, gated on line of sight like any other. */
  onInsight: (person: Person, text: string, kind: 'idea' | 'gain' | 'setback') => void;
  /** Households by id, so `directWork` can tell who heads a house. */
  householdsById: Map<number, Household>;
  /**
   * Outsiders somebody from each band actually saw on its ground, M11 phase
   * 14a. The territory engine reads this rather than the people hash — a
   * band resents the strangers it saw, not the ones who were there.
   */
  sightings: Sightings;
  /**
   * To find the patch a band remembers when it sends people to it. Only ever
   * asked about a cell the band already knows holds that kind — the map says
   * *that* it is there, the hash says which bush.
   */
  nodeHash: SpatialHash<ResourceNode>;
  /** Physical lookup for targeted NPC site gathering; small policy fixtures may omit it. */
  constructionSupply?: { nodeById: (id: number) => ResourceNode | undefined; carry: CarryConfig };
  /** Geographic migration policy supplied only by the active frontier coordinator. */
  migration?: ComarcaMigrationContext;
}

export class BandSystem {
  /** Chief per band, by band id. Read by the authority system. */
  readonly chiefByBand = new Map<number, number>();

  /**
   * Last day each site visibly moved, and the reading that said so.
   *
   * Kept here rather than on `Building` because it is the band's judgement
   * about its own work, not a property of the structure — and the simulation
   * has no other reason to remember it.
   */
  private readonly siteProgress = new Map<number, { mark: number; day: number }>();

  /**
   * The last day each band's chief seriously weighed a raid, by band id.
   *
   * Here rather than on `Band` for the reason `siteProgress` is: it is the
   * band's own deliberation about itself, not a fact about the world, and
   * nothing outside this file has any business reading it.
   */
  private readonly raidConsidered = new Map<number, number>();

  /** First day of sustained local food exhaustion, by band. */
  private readonly foodFailureSince = new Map<number, number>();


  /** Last day each band reckoned with a plot against its king, M15 phase 39c. */
  private readonly coupConsidered = new Map<number, number>();

  /** Last day each tributary band sent its tribute, M15 phase 39d. */
  private readonly tributePaid = new Map<number, number>();

  /** Living members by band, refreshed at the top of `daily`. */
  private readonly membersByBand = new Map<number, Person[]>();

  /** A band's living members today; empty for a band nobody is left in. */
  private membersOf(bandId: number): Person[] {
    return this.membersByBand.get(bandId) ?? [];
  }

  /** Band names by id, refreshed at the top of `daily`, for chronicle lines. */
  private readonly bandNames = new Map<number, string>();
  /** Each band's camp at the start of the daily pass, for relocation scoring. */
  private readonly bandHomes = new Map<number, { x: number; y: number }>();

  daily(bands: Band[], people: Person[], ctx: BandContext): void {
    const byBand = new Map<number, Person[]>();
    for (const person of people) {
      if (!person.alive) continue;
      const list = byBand.get(person.bandId);
      if (list) list.push(person);
      else byBand.set(person.bandId, [person]);
    }

    this.membersByBand.clear();
    for (const [bandId, list] of byBand) this.membersByBand.set(bandId, list);
    this.bandNames.clear();
    this.bandHomes.clear();
    for (const band of bands) {
      this.bandNames.set(band.id, band.name);
      if (!band.outcast) this.bandHomes.set(band.id, { x: band.homeX, y: band.homeY });
    }

    const outcastBand = bands.find(b => b.outcast);
    const outcasts = outcastBand ? byBand.get(outcastBand.id) ?? [] : [];

    for (const band of bands) {
      const members = byBand.get(band.id) ?? [];
      if (members.length === 0) {
        this.chiefByBand.delete(band.id);
        band.chiefId = null;
        band.chiefSince = null;
        continue;
      }

      this.chooseChief(band, members, ctx);
      if (!band.outcast) this.considerRelocation(band, members, ctx);
      this.considerComarcaMigration(band, members, ctx);
      this.assignJobs(band, members, ctx);
      this.considerExile(band, members, ctx);
      this.considerRebellion(band, members, ctx);
      if (!band.outcast) this.considerCoup(band, members, ctx);
      // Re-read per band: `outcasts` was gathered before this loop, and an
      // outcast one band has just taken in is no longer anybody's to take.
      // Before M11 phase 15d that was only latent — it needed a wanderer
      // within `ADOPTION_RADIUS` of two camps on the same day — and then an
      // escaped captive walking home past their captors' camp was adopted by
      // both bands in one day, the second founding them a household of its own.
      const stillOut = outcasts.filter(person => person.bandId === outcastBand!.id &&
        // An escapee goes home, not to whoever is nearest — see `Captivity.ts`
        // — unless nobody is left at home to take them.
        (person.captiveFrom === null || person.captiveFrom === band.id ||
          (byBand.get(person.captiveFrom)?.length ?? 0) === 0));
      if (!band.outcast && stillOut.length > 0) this.considerAdoption(band, members, stillOut, ctx);
      if (!band.outcast) this.markTerritory(band, members);
      if (!band.outcast) this.considerStance(band, members, bands, ctx);
      if (!band.outcast) this.considerTerritory(band, members, ctx, outcastBand?.id);
      if (!band.outcast) this.considerRaid(band, members, ctx, outcastBand?.id);
      if (ctx.day % PLANNING_INTERVAL === 0) this.planBuildings(band, members, ctx);
      this.directWork(band, members, ctx);
      if (!band.outcast) this.levyTaxes(band, members, ctx);
    }
  }

  // -------------------------------------------------------------------------
  // Chiefs
  // -------------------------------------------------------------------------

  private considerRelocation(band: Band, members: Person[], ctx: BandContext): void {
    considerBandRelocation(band, members, ctx, this.foodFailureSince, this.bandHomes);
  }

  private considerComarcaMigration(band: Band, members: Person[], ctx: BandContext): void {
    considerBandComarcaMigration(band, members, ctx, this.chiefByBand);
  }

  private chooseChief(band: Band, members: Person[], ctx: BandContext): void {
    selectBandChief(band, members, ctx, this.chiefByBand, candidate => this.standingScore(candidate, band, members, ctx));
  }

  private standingScore(candidate: Person, band: Band, members: Person[], ctx: BandContext): number {
    return bandStandingScore(candidate, band, members, ctx);
  }

  // -------------------------------------------------------------------------
  // Work
  // -------------------------------------------------------------------------

  private assignJobs(band: Band, members: Person[], ctx: BandContext): void {
    assignBandJobs(band, members, ctx, this.chiefByBand);
  }

  // -------------------------------------------------------------------------
  // War and peace
  // -------------------------------------------------------------------------

  private considerStance(band: Band, members: Person[], bands: Band[], ctx: BandContext): void {
    considerDiplomaticStance(band, members, bands, ctx, this.chiefByBand,
      chief => this.considerSubmission(band, chief, members, ctx));
  }

  private considerSubmission(band: Band, chief: Person, members: Person[], ctx: BandContext): void {
    considerDiplomaticSubmission(band, chief, members, ctx, this.chiefByBand,
      bandId => this.membersOf(bandId), bandId => this.bandName(bandId),
      overlord => this.payTribute(band, chief, members, overlord, ctx));
  }

  private payTribute(band: Band, chief: Person, members: Person[], overlord: number, ctx: BandContext): void {
    payTribute(band, chief, members, overlord, ctx, this.tributePaid, person => this.fitToTravel(person));
  }

  private levyTaxes(band: Band, members: Person[], ctx: BandContext): void {
    levyTaxes(band, members, ctx, this.chiefByBand.get(band.id), person => this.fitToTravel(person));
  }

  // -------------------------------------------------------------------------
  // Plots against a king
  // -------------------------------------------------------------------------

  private considerCoup(band: Band, members: Person[], ctx: BandContext): void {
    considerPoliticalCoup(band, members, ctx, this.chiefByBand, this.coupConsidered);
  }

  private considerRebellion(band: Band, members: Person[], ctx: BandContext): void {
    considerPoliticalRebellion(band, members, ctx, this.chiefByBand, candidate => this.standingScore(candidate, band, members, ctx));
  }

  // -------------------------------------------------------------------------
  // Building
  // -------------------------------------------------------------------------

  private planBuildings(band: Band, members: Person[], ctx: BandContext): void {
    planBuildings(band, members, ctx, this.chiefByBand, this.siteProgress);
  }

  private directWork(band: Band, members: Person[], ctx: BandContext): void {
    directBandWork(band, members, ctx, this.chiefByBand.get(band.id));
  }

  private fitForOrders(leader: Person, member: Person): boolean {
    return fitForOrders(leader, member);
  }

  private fitToTravel(person: Person): boolean {
    return fitToTravel(person);
  }

  // -------------------------------------------------------------------------
  // Exile
  // -------------------------------------------------------------------------

  private considerExile(band: Band, members: Person[], ctx: BandContext): void {
    considerBandExile(band, members, ctx, this.chiefByBand);
  }

  private considerAdoption(band: Band, members: Person[], outcasts: Person[], ctx: BandContext): void {
    considerBandAdoption(band, members, outcasts, ctx);
  }

  // -------------------------------------------------------------------------
  // Raids
  // -------------------------------------------------------------------------

  private considerRaid(
    band: Band, members: Person[], ctx: BandContext, outcastBandId: number | undefined
  ): void {
    considerOrganizedRaid(band, members, ctx, outcastBandId, {
      chiefByBand: this.chiefByBand,
      raidConsidered: this.raidConsidered,
      fitForOrders: (leader, member) => this.fitForOrders(leader, member),
      fitToTravel: person => this.fitToTravel(person),
      bandName: bandId => this.bandName(bandId),
      territoryRadius: TERRITORY_RADIUS,
    });
  }

  /** A band's name, for a chronicle line. 'strangers' for a band that has gone. */
  private bandName(bandId: number): string {
    return this.bandNames.get(bandId) ?? 'strangers';
  }

  // -------------------------------------------------------------------------
  // Territory
  // -------------------------------------------------------------------------

  private markTerritory(band: Band, members: Person[]): void {
    markBandTerritory(band, members);
  }

  private considerTerritory(band: Band, members: Person[], ctx: BandContext, outcastBandId: number | undefined): void {
    considerTerritorialRelations(band, members, ctx, outcastBandId);
  }
}



