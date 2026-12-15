/** Existing political dues, kept apart from ordinary band provisioning and work. */
import type { Band } from '../core/Simulation.ts';
import type { Person } from '../entities/Person.ts';
import type { Household } from '../entities/Household.ts';
import type { Building } from '../entities/Building.ts';
import type { BandContext } from './BandSystem.ts';
import { LEVY_EVERY_DAYS, TRIBUTE_EVERY_DAYS, TRIBUTE_SHARE, TAX_RATES, dueFrom, keepsAccounts, npcTaxRate, taxResentment } from '../social/Polity.ts';
import { isLarder, portions, mostOf } from '../social/Feast.ts';
import { techPower } from '../knowledge/Tech.ts';
import { telemetry } from '../core/Telemetry.ts';
import { moduleEnabled, type ModuleId } from '../core/SimulationModules.ts';
import { t } from '../../i18n/i18n.ts';

type TributeContext = Pick<BandContext, 'disabledModules' | 'day' | 'tributeStoreOf' | 'command'>;
type LevyContext = Pick<BandContext, 'disabledModules' | 'day' | 'tick' | 'templeOf' | 'householdsById' | 'buildings' | 'relationships' | 'command'>;
type TravelEligibility = (person: Person) => boolean;

/**
 * Every `TRIBUTE_EVERY_DAYS`, the tributary's chief sends one of its people
 * to carry a share of what the band holds — its temple, or whatever its
 * members carry — to the overlord's store (`render`, aimed at
 * `renderInto`). The bearer may refuse like anybody told to do anything,
 * and that is a tribute not paid.
 */
export function payTribute(band: Band, chief: Person, members: Person[], overlord: number,
  ctx: TributeContext, tributePaid: Map<number, number>, fitToTravel: TravelEligibility): void {
  if (!moduleEnabled('politicalDues', ctx.disabledModules)) return;
  const last = tributePaid.get(band.id);
  if (last !== undefined && ctx.day - last < TRIBUTE_EVERY_DAYS) return;
  const into = ctx.tributeStoreOf(overlord);
  if (!into) return;
  tributePaid.set(band.id, ctx.day);

  const own = ctx.tributeStoreOf(band.id);
  const bearers = members.filter(m => !m.isChild && !m.isPlayer && m.captiveOf === null &&
    m.order === null && fitToTravel(m)).sort((a, b) => a.id - b.id);
  if (bearers.length === 0) return;
  let target: { buildingId?: number; itemId: string; count: number } | null = null;
  let bearer: Person | null = null;
  const atHome = own ? mostOf(own.store) : null;
  if (own && atHome && own.id !== into.id) {
    const due = Math.max(1, Math.floor(portions(own.store) * TRIBUTE_SHARE));
    bearer = bearers[0]!;
    target = { buildingId: own.id, itemId: atHome, count: Math.min(due, own.store.count(atHome)) };
  } else {
    let held = 0;
    for (const member of bearers) {
      const item = mostOf(member.inventory);
      const count = item === null ? 0 : member.inventory.count(item);
      if (item !== null && count > held) {
        bearer = member;
        held = count;
        target = { itemId: item, count: Math.max(1, Math.floor(count * TRIBUTE_SHARE * 4)) };
      }
    }
  }
  if (!bearer || !target) {
    telemetry.count('tribute_nothing_to_send');
    return;
  }
  telemetry.count('tribute_ordered');
  if (ctx.command(chief, bearer, 'render', target)) {
    bearer.renderInto = into.id;
    telemetry.count('tribute_sent');
  } else {
    telemetry.count('tribute_refused');
  }
}

// -------------------------------------------------------------------------
// Taxes
// -------------------------------------------------------------------------

/**
 * The levy — M15 phase 38b, `taxation`. Once a day, a chief who knows how to
 * tax tells the household whose turn has come, and who holds the most food,
 * to carry its share to the temple (`render`). The household carries it
 * itself: the dues were brought, not fetched.
 *
 * What a household holds is its home's store, when the home is somewhere
 * food can be kept, and the food its members are carrying. **Measured**: the
 * first version read the home's store alone, and on `polity` every home was a
 * windbreak — a roof that keeps nothing — so no household ever owed anything.
 * The bearer pays out of their own hands first, and from the home store when
 * that is where the food is.
 *
 * Deterministic, as everything in this system must be (its `rng` is the
 * forest's): who pays is chosen by turn and by holdings, never by a roll. The
 * compliance roll is `command`'s own, against `ORDER_COST.render`. The
 * chief's own household is not taxed — the oldest exemption there is, and
 * the one that makes the levy widen the gap it was meant to fill.
 *
 * Every adult of the taxed household thinks the worse of the chief for it,
 * by `taxResentment`: a heavy share is what feeds `considerRebellion`.
 */
export function levyTaxes(band: Band, members: Person[], ctx: LevyContext,
  chiefId: number | undefined, fitToTravel: TravelEligibility): void {
  if (!moduleEnabled('politicalDues', ctx.disabledModules)) return;
  const chief = chiefId === undefined ? undefined : members.find(m => m.id === chiefId);
  if (!chief || techPower(chief, 'taxation') <= 0) return;
  if (!chief.isPlayer) band.taxRate = npcTaxRate(chief);
  const rate = band.taxRate ?? 0;
  const temple = ctx.templeOf(band.id);
  if (rate <= 0 || !temple) return;

  // Who may carry a household's due: never the player's character — an
  // order from a chief is the player's to obey or not, the rule
  // `orderAmends` keeps for the same reason.
  const mayBear = (m: Person) => !m.isChild && !m.isPlayer && m.captiveOf === null &&
    m.order === null && fitToTravel(m);

  let payer: Household | null = null;
  let most = 0;
  for (const household of ctx.householdsById.values()) {
    if (household.bandId !== band.id || household.extinct) continue;
    if (household.id === chief.householdId) continue;
    if (ctx.day - household.lastLevyDay < LEVY_EVERY_DAYS) continue;
    const food = householdFood(household, members, temple, ctx);
    if (food > most || (food === most && payer !== null && household.id < payer.id)) {
      payer = household;
      most = food;
    }
  }
  if (!payer) return;

  const givenSince = payer.contributed - payer.contributedAtLevy;
  const due = dueFrom(most, rate, givenSince, keepsAccounts(chief));
  payer.lastLevyDay = ctx.day;
  payer.contributedAtLevy = payer.contributed;
  if (due < 1) {
    telemetry.count('levy_nothing_owed');
    return;
  }

  // The bearer: whoever of the household carries the most of one food, or
  // — if the home store holds more of something than anybody carries — the
  // first fit adult, sent to fetch it from home.
  const household = payer;
  const bearers = members.filter(m => m.householdId === household.id && mayBear(m)).sort((a, b) => a.id - b.id);
  let bearer: Person | null = null;
  let dish: string | null = null;
  let held = 0;
  for (const member of bearers) {
    const item = mostOf(member.inventory);
    const count = item === null ? 0 : member.inventory.count(item);
    if (item !== null && count > held) {
      bearer = member;
      dish = item;
      held = count;
    }
  }
  const home = larderHome(household, temple, ctx);
  const atHome = home ? mostOf(home.store) : null;
  const homeHeld = home && atHome ? home.store.count(atHome) : 0;
  let target: { buildingId?: number; itemId: string; count: number } | null = null;
  if (home && atHome && homeHeld > held && bearers.length > 0) {
    bearer = bearers[0]!;
    target = { buildingId: home.id, itemId: atHome, count: Math.min(due, homeHeld) };
  } else if (bearer && dish) {
    target = { itemId: dish, count: Math.min(due, held) };
  }
  if (!bearer || !target) {
    telemetry.count('levy_nobody_to_bring_it');
    return;
  }

  chief.noteDid('levy');
  telemetry.count('levy_ordered');
  for (const member of members) {
    if (member.householdId !== household.id || member.isChild) continue;
    ctx.relationships.addDeed(member.id, chief.id, -taxResentment(rate, member), ctx.tick);
  }
  if (ctx.command(chief, bearer, 'render', target)) {
    telemetry.count('levy_obeyed');
  } else {
    telemetry.count('levy_refused');
  }
}

/** A household's home, when it is somewhere food is kept and is not the temple itself. */
function larderHome(household: Household, temple: Building, ctx: LevyContext): Building | null {
  if (household.homeBuildingId === null || household.homeBuildingId === temple.id) return null;
  const home = ctx.buildings.find(b => b.id === household.homeBuildingId);
  return home && isLarder(home) ? home : null;
}

/** What a household holds for the levy: its larder at home and what its members carry. */
function householdFood(household: Household, members: Person[], temple: Building, ctx: LevyContext): number {
  const home = larderHome(household, temple, ctx);
  let food = home ? portions(home.store) : 0;
  for (const member of members) if (member.householdId === household.id) food += portions(member.inventory);
  return food;
}

// Public levy selection and the physical destination of a tribute.
interface TaxRateContext {
  readonly disabledModules?: readonly ModuleId[];
  readonly bands: readonly Band[];
  readonly chiefByBand: ReadonlyMap<number, number>;
  readonly setRefusal: (text: string) => void;
}

/**
 * The player's government sets the levy — M15 phase 38b. Refused, with the
 * reason in `lastRefusal`, unless `chief` leads their band and knows how to
 * tax; and only to one of `TAX_RATES`.
 */
export function setBandTaxRate(chief: Person, rate: number, ctx: TaxRateContext): boolean {
  if (!moduleEnabled('politicalDues', ctx.disabledModules)) {
    ctx.setRefusal(t('This action belongs to a disabled simulation module'));
    return false;
  }
  const band = ctx.bands.find(b => b.id === chief.bandId);
  if (!band || ctx.chiefByBand.get(band.id) !== chief.id) {
    ctx.setRefusal(t('only the chief can set the levy'));
    return false;
  }
  if (techPower(chief, 'taxation') <= 0) {
    ctx.setRefusal(t('nobody here knows how to levy a tax'));
    return false;
  }
  if (!(TAX_RATES as readonly number[]).includes(rate)) return false;
  band.taxRate = rate;
  return true;
}

/**
 * Where tribute to `bandId` is carried: its temple, or else its largest
 * larder, ties by id. Null if it has nowhere to keep anything.
 */
export function selectTributeStore(bandId: number, temple: Building | null, buildings: readonly Building[]): Building | null {
  if (temple) return temple;
  let best: Building | null = null;
  for (const building of buildings) {
    if (building.ownerBandId !== bandId || !isLarder(building)) continue;
    if (!best || building.def.storage > best.def.storage ||
      (building.def.storage === best.def.storage && building.id < best.id)) best = building;
  }
  return best;
}
