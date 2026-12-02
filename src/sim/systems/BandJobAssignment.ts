/** Existing daily job assignment; ordinary guards and temple-fed soldiers are distinct. */
import type { Band } from '../core/Simulation.ts';
import type { Person } from '../entities/Person.ts';
import { JOB_IDS, type JobId } from '../entities/Job.ts';
import { techPower } from '../knowledge/Tech.ts';
import { MEMBERS_PER_GUARD } from '../social/Defence.ts';
import { mayKeepSoldier } from '../social/Polity.ts';
import { portions } from '../social/Feast.ts';
import type { BandContext } from './BandSystem.ts';

type JobContext = Pick<BandContext, 'buildings' | 'sightings' | 'templeOf' | 'assignJob'>;

/**
 * The chief settles unemployed adults into a job.
 *
 * One a day, and only ever the job the band currently has fewest of — a
 * deterministic rule rather than a rolled one, so no draw is spent choosing
 * who does what and the fork order in `Simulation`'s constructor is
 * untouched. A job is a lean on the utility scorer, not a guarantee of
 * competence, so there is no reason to match a candidate's existing skill:
 * that would only concentrate work further, which `Brain`'s own bias
 * already does once someone has the job.
 *
 * **M9.5 phase 4c:** a chief who has never had the idea of setting one
 * person to one task hands nothing out. `Simulation.assignJob` refuses this
 * for itself and says why, so the test here is not what enforces the rule —
 * it is what stops a band from asking the same impossible question once a
 * day for years, overwriting `lastRefusal` with an NPC chief's disappointment
 * while the player is reading their own.
 */
export function assignBandJobs(band: Band, members: Person[], ctx: JobContext,
  chiefByBand: ReadonlyMap<number, number>): void {
  const chiefId = chiefByBand.get(band.id);
  if (chiefId === undefined) return;
  const chief = members.find(m => m.id === chiefId);
  if (!chief) return;
  if (techPower(chief, 'division_of_labour') <= 0) return;

  const unassigned = members.filter(m => !m.isChild && m.job === null && m.id !== chief.id);
  if (unassigned.length === 0) return;

  // Built from `JOB_IDS` rather than written out. The hand-written version
  // had to be edited in step with that list, and M8.2's farmer is exactly the
  // edit it would have been forgotten on: a fifth job counted as `undefined`
  // would have compared `undefined < fewest` as false for ever and the new
  // job would never once have been handed out.
  const counts = Object.fromEntries(JOB_IDS.map(id => [id, 0])) as Record<JobId, number>;
  for (const member of members) if (member.job) counts[member.job]++;

  // A job nobody in this band can act on is a third of a band standing idle,
  // and the farmer is the first job in the table that can be in that
  // position: `sow` and `reap` both need a finished plot, and a band with no
  // ground broken has nothing for a farmer to do. Filtered here rather than
  // in `Brain`, because the scorer's answer to "there is no field" is
  // correctly *nothing*, and a person whose job's verbs all score zero is
  // simply a person who has been damped on every other kind of work.
  const offered = JOB_IDS.filter(id =>
    (id !== 'farmer' ||
      ctx.buildings.some(b => b.crop !== null && b.complete && b.ownerBandId === band.id)) &&
    // M11 phase 15e: a guard only for a band that has seen strangers on its
    // ground (`ctx.sightings`, written by members' own eyes), and no more
    // than one for every `MEMBERS_PER_GUARD`. A band nobody visits has
    // nothing for one to do, and one with a guard in every household is
    // one that has stopped working.
    (id !== 'guard' || (
      counts.guard < Math.ceil(members.length / MEMBERS_PER_GUARD) &&
      [...(ctx.sightings.get(band.id)?.values() ?? [])].some(seen => seen.bandId !== band.id))) &&
    // M15 phase 38b: a soldier only for a chief who knows how to keep one,
    // and only as many as the temple can feed. A band without it never
    // offers the job, so the counting above is unchanged for it.
    (id !== 'soldier' || templeCanKeepSoldier(chief, band, members, counts.soldier, ctx)));

  let wanted: JobId = offered[0] ?? JOB_IDS[0]!;
  let fewest = Infinity;
  for (const id of offered) {
    if (counts[id] < fewest) {
      fewest = counts[id];
      wanted = id;
    }
  }

  ctx.assignJob(chief, unassigned[0]!, wanted);
}

/** Whether the chief can take another soldier into the temple's pay. */
function templeCanKeepSoldier(chief: Person, band: Band, members: Person[], soldiers: number, ctx: Pick<JobContext, 'templeOf'>): boolean {
  const temple = ctx.templeOf(band.id);
  return temple !== null && mayKeepSoldier(chief, portions(temple.store), soldiers, members.length);
}
