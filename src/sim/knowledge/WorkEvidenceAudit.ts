/**
 * Bounded, opt-in measurement of work and exposure. These records are for
 * the headless laboratory, not knowledge available to an NPC. A carried
 * yield is not gross production, a nearby demonstration is not a witnessed
 * completed harvest, and a copied belief is not a measured personal skill.
 */
type Outcome = 'completed' | 'interrupted' | 'failed';
type Attempt = { actor: number; key: string; ticks: number; workTicks: number;
  carriedNutrition: number; outcome: Outcome };
type Extraction = { actor: number; key: string; resource: string; tool: string;
  offeredUnits: number; carriedUnits: number; sourceEatenUnits: number; room: number;
  remaining: number | null };
type Exposure = { observer: number; actor: number; key: string;
  beliefSource: string | null; copied: boolean };
const LIMIT = 4096;
function group<T>(map: Map<string, T>, key: string, create: () => T): T | undefined {
  const prior = map.get(key);
  if (prior !== undefined) return prior;
  if (map.size >= LIMIT) return undefined;
  const row = create();
  map.set(key, row);
  return row;
}
export class WorkEvidenceAudit {
  private readonly attempts = new Map<string, {
    actor: number; key: string; count: number; ticks: number; workTicks: number;
    carriedNutrition: number; beliefSamples: number; beliefRateSum: number;
    outcomes: Record<Outcome, number>;
  }>();
  private readonly extractions = new Map<string, {
    actor: number; key: string; resource: string; tool: string; count: number;
    offeredUnits: number; carriedUnits: number; sourceEatenUnits: number;
    noRoom: number; insufficientRoom: number; emptyAfter: number;
  }>();
  private readonly exposures = new Map<string, {
    observer: number; actor: number; key: string; count: number; copied: number;
    sources: Record<string, number>;
  }>();
  private readonly alongside = new Map<string, {
    actor: number; other: number; action: string; otherAction: string; samples: number;
  }>();
  private dropped = { attempts: 0, extractions: 0, exposures: 0, alongside: 0 };

  recordAttempt(a: Attempt): void {
    const row = group(this.attempts, JSON.stringify([a.actor, a.key]), () => ({
      actor: a.actor, key: a.key, count: 0, ticks: 0, workTicks: 0,
      carriedNutrition: 0, beliefSamples: 0, beliefRateSum: 0,
      outcomes: { completed: 0, interrupted: 0, failed: 0 },
    }));
    if (!row) { this.dropped.attempts++; return; }
    row.count++; row.ticks += a.ticks; row.workTicks += a.workTicks;
    row.carriedNutrition += a.carriedNutrition; row.outcomes[a.outcome]++;
    // Match ActionSystem.finish's existing belief-learning gate exactly.
    if (a.ticks >= 20) {
      row.beliefSamples++;
      row.beliefRateSum += a.carriedNutrition / a.ticks * 100;
    }
  }

  recordExtraction(a: Extraction): void {
    const row = group(this.extractions, JSON.stringify([a.actor, a.key, a.resource, a.tool]), () => ({
      actor: a.actor, key: a.key, resource: a.resource, tool: a.tool, count: 0,
      offeredUnits: 0, carriedUnits: 0, sourceEatenUnits: 0,
      noRoom: 0, insufficientRoom: 0, emptyAfter: 0,
    }));
    if (!row) { this.dropped.extractions++; return; }
    row.count++; row.offeredUnits += a.offeredUnits;
    row.carriedUnits += a.carriedUnits; row.sourceEatenUnits += a.sourceEatenUnits;
    if (a.room <= 0) row.noRoom++;
    if (a.room < a.offeredUnits - a.sourceEatenUnits) row.insufficientRoom++;
    if (a.remaining !== null && a.remaining <= 0) row.emptyAfter++;
  }

  recordExposure(a: Exposure): void {
    const row = group(this.exposures, JSON.stringify([a.observer, a.actor, a.key]), () => ({
      observer: a.observer, actor: a.actor, key: a.key, count: 0, copied: 0,
      sources: {} as Record<string, number>,
    }));
    if (!row) { this.dropped.exposures++; return; }
    row.count++; if (a.copied) row.copied++;
    const source = a.beliefSource ?? 'none';
    row.sources[source] = (row.sources[source] ?? 0) + 1;
  }

  /** One pair per existing working-alongside pass; never read private skills. */
  recordAlongside(actor: number, other: number, action: string, otherAction: string): void {
    const row = group(this.alongside, JSON.stringify([actor, other, action, otherAction]), () => ({
      actor, other, action, otherAction, samples: 0,
    }));
    if (!row) { this.dropped.alongside++; return; }
    row.samples++;
  }

  snapshot() {
    return {
      attempts: [...this.attempts.values()].map(row => ({ ...row, outcomes: { ...row.outcomes } })),
      extractions: [...this.extractions.values()].map(row => ({ ...row })),
      exposures: [...this.exposures.values()].map(row => ({ ...row, sources: { ...row.sources } })),
      alongside: [...this.alongside.values()].map(row => ({ ...row })),
      dropped: { ...this.dropped },
    };
  }
}

/** A synchronous laboratory run owns this state; it is never serialized. */
export let activeWorkEvidenceAudit: WorkEvidenceAudit | undefined;
export function withWorkEvidenceAudit<T>(run: () => T) {
  if (activeWorkEvidenceAudit) throw Error('A work evidence audit is already active');
  const audit = new WorkEvidenceAudit();
  activeWorkEvidenceAudit = audit;
  try { return { result: run(), audit: audit.snapshot() }; }
  finally { activeWorkEvidenceAudit = undefined; }
}
