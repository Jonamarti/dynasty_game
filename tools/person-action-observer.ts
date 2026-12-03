import { JOB_IDS, JOBS } from '../src/sim/entities/Job.ts';
import type { Person } from '../src/sim/entities/Person.ts';
import type { JobWatch, StallWatch, WildlifeWatch } from './simcheck.ts';

/** Read-only view of the person fields used by these scenario observers. */
type ObservedPerson = Pick<Person, 'id' | 'action' | 'job' | 'needs' | 'order' | 'actionTimer' |
  'x' | 'y' | 'workedTicks'>;

/**
 * Independent per-tick observations. Only the job comparison waits for the
 * first occupation; sleep and stalls are meaningful in pre-technological worlds.
 * Counters are report data only; no simulation state is modified.
 */
export class PersonActionObserver {
  private jobsExist = false;
  private readonly sleeperFatigue = new Map<number, number>();
  private readonly stallState =
    new Map<number, { x: number; y: number; action: string; workedTicks: number; ticks: number }>();

  constructor(
    private readonly actionTotals: Record<string, number>,
    private readonly jobs: JobWatch,
    private readonly watch: Pick<WildlifeWatch, 'sleepStarts' | 'sleepFatigueFalls'>,
    private readonly stall: StallWatch,
  ) {}

  observe(living: readonly ObservedPerson[], ticksPerDay: number): void {
    // Cheap: a scan of the living once per step, and only until it latches.
    if (!this.jobsExist && living.some(person => person.job !== null)) this.jobsExist = true;
    for (const person of living) {
      this.actionTotals[person.action] = (this.actionTotals[person.action] ?? 0) + 1;

      // Every job, not just the one this person holds: the control group for
      // "does a forager forage more than a non-forager" is everyone who is
      // not a forager, which includes hunters, builders and the unemployed
      // alike.
      //
      // **Only from the first job in the world onward.** M9.5 phase 4c put
      // `division_of_labour` in front of every job, so a run now opens with a
      // stretch — a whole year on some seeds — in which nobody holds one and
      // every tick of it lands in the control group. That is not a control
      // group: it is the same world before the arrangement existed, and
      // comparing a handful of late holders against it measures the calendar
      // rather than the bias. On `craft` it inverted the reading outright,
      // 12.1% against 12.9%, on a seed that read +4.9 points when jobs were
      // handed out from day one. The measurement was wrong, not the world.
      if (this.jobsExist) {
        for (const id of JOB_IDS) {
          const onThatJobsWork = JOBS[id].actions.includes(person.action);
          if (person.job === id) {
            this.jobs.holderTicks[id]++;
            if (onThatJobsWork) this.jobs.holderMatchTicks[id]++;
          } else {
            this.jobs.otherTicks[id]++;
            if (onThatJobsWork) this.jobs.otherMatchTicks[id]++;
          }
        }
      }

      // Sleep: did fatigue actually fall while they were under the roof?
      if (person.action === 'sleep') {
        const before = this.sleeperFatigue.get(person.id);
        if (before === undefined) {
          this.watch.sleepStarts++;
          this.sleeperFatigue.set(person.id, person.needs.fatigue);
        } else if (person.needs.fatigue < before) {
          this.watch.sleepFatigueFalls++;
          this.sleeperFatigue.set(person.id, person.needs.fatigue);
        }
      } else {
        this.sleeperFatigue.delete(person.id);
      }

      // Stalled: under an order, mid-action rather than walking there
      // (`actionTimer === 0` means no committed action is under way), and
      // neither position, action, nor `workedTicks` moved since the last
      // step. `workedTicks` matters alongside position: `doBuild` tracks its
      // progress on the site rather than on a timer, so a person can stand
      // at the same spot doing the same `build` action, genuinely working,
      // for longer than a day on a big structure — indistinguishable from a
      // freeze by position and action alone. `workedTicks` climbing is what
      // tells the two apart without this watch needing to know anything
      // about buildings specifically.
      if (person.order !== null && person.actionTimer === 0) {
        const was = this.stallState.get(person.id);
        const moved = was ? Math.hypot(person.x - was.x, person.y - was.y) : Infinity;
        const workedMore = was ? person.workedTicks > was.workedTicks : true;
        const ticks =
          was && moved <= 0.05 && was.action === person.action && !workedMore ? was.ticks + 1 : 0;
        if (ticks >= ticksPerDay) {
          this.stall.stalledPeople++;
          this.stallState.set(person.id,
            { x: person.x, y: person.y, action: person.action, workedTicks: person.workedTicks, ticks: 0 });
        } else {
          this.stallState.set(person.id,
            { x: person.x, y: person.y, action: person.action, workedTicks: person.workedTicks, ticks });
        }
      } else {
        this.stallState.delete(person.id);
      }
    }
  }
}
