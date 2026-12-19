/** #234 V1 functional experiment, not an accepted default policy.
 * Admission is distinct from scoring and drive arbitration. Only an
 * action-wide definite body refusal can suppress a row in this slice.
 * A target-specific rejection, unknown route or accepted risk cannot
 * be extrapolated to all offers of the same action. */
import { evaluateRestBody, type RestBodyAssessment, type RestBodyReason, type RestVerb } from '../core/RestPolicy.ts';

export type ExperimentalAdmissionPolicy = 'legacy' | 'body_gate' | 'thirst_gate';
export type BodyEntryCheck = { readonly action: RestVerb; readonly phase: 'entry';
  readonly mode: 'shadow' | 'enforced' } & RestBodyAssessment;
type Row = { readonly id: string };
type Actor = { readonly isChild: boolean; readonly isPlayer: boolean; readonly order: string | null };
type Needs = Parameters<typeof evaluateRestBody>[1];

export function bodyAdmissionApplies(policy: ExperimentalAdmissionPolicy, actor: Actor,
  restricted: boolean): boolean {
  return policy !== 'legacy' && !restricted && !actor.isChild && !actor.isPlayer && actor.order === null;
}

/** One check per relevant body verb, never a new score or a world search.
 * Every positive row sharing this verb has the same body constraint. */
export function assessBodyEntry(rows: readonly Row[], needs: Needs, ordered: boolean,
  nightSleep: boolean, dayFraction: number, amplitude: number, enforced: boolean, enforcedReason?: RestBodyReason): BodyEntryCheck[] {
  const checks: BodyEntryCheck[] = [];
  for (const verb of ['sleep', 'rest'] as const) {
    if (!rows.some(row => row.id === verb)) continue;
    const assessment = evaluateRestBody(verb, needs, ordered, nightSleep, dayFraction, amplitude);
    const applies = enforced && (enforcedReason === undefined || assessment.reason === enforcedReason);
    checks.push({ action: verb, phase: 'entry', mode: applies ? 'enforced' : 'shadow', ...assessment });
  }
  return checks;
}

/** Stable row identity/order/score, including duplicate offers. The caller
 * still owns selection and fallback; no new score, RNG, or priority. */
export function admitBodyRows<T extends Row>(rows: T[], checks: readonly BodyEntryCheck[]): T[] {
  const refused = checks.filter(check => check.mode === 'enforced' && check.status === 'rule_refused');
  return refused.length === 0 ? rows : rows.filter(row => !refused.some(check => check.action === row.id));
}
