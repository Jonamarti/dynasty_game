/** #234 V2: experimental comparison of row competition, not new weights.
 * The caller owns known targets, body admission, protection and route rules.
 * No scorer, world lookup, RNG, mutation, or verb-specific rescue here. */
import { actionsForDrive, COMMITMENT_DRIVES, type CommitmentDrive } from './Commitment.ts';
import type { DrivePressures } from './Drives.ts';

export type ExperimentalArbitrationPolicy = 'dominant' | 'eligible_union' | 'joint';
type Row = { readonly id: string };
export function arbitrationPolicyFor(policy: ExperimentalArbitrationPolicy,
  bodyGateActive: boolean): ExperimentalArbitrationPolicy {
  return bodyGateActive ? policy : 'dominant';
}

/** Eligible need answers plus existing protected care/defense, preserving
 * exact positive row identities, order, and duplicates. With no eligible
 * need, fall back to the same admitted set as the legacy selector.
 * Joint leaves all admitted rows in competition. No additional reward is
 * assigned to a pressure already represented by the utility scorer. */
export function competingDriveRows<T extends Row>(policy: Exclude<ExperimentalArbitrationPolicy, 'dominant'>,
  admitted: T[], pressures: DrivePressures, entryPressure: number,
  answers: (drive: CommitmentDrive, action: string) => boolean,
  protectedAction: (action: string) => boolean): {
    pool: T[]; eligible: CommitmentDrive[]; needPool: T[];
  } {
  const relevant = new Set<string>();
  const eligible: CommitmentDrive[] = [];
  for (const drive of COMMITMENT_DRIVES) {
    if (pressures[drive] < entryPressure) continue;
    const readers = actionsForDrive(drive);
    let answered = false;
    for (const row of admitted) {
      if (!readers.includes(row.id) || !answers(drive, row.id)) continue;
      relevant.add(row.id);
      answered = true;
    }
    if (answered) eligible.push(drive);
  }
  const needPool = eligible.length === 0 ? admitted :
    admitted.filter(row => relevant.has(row.id) || protectedAction(row.id));
  return { pool: policy === 'joint' ? admitted : needPool, eligible, needPool };
}
