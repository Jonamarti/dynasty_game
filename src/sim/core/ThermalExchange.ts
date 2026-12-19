/** Arithmetic shared by the detailed body's cold update and future #234 V3
 * diagnostics. Callers own actual or hypothetical exposure and protection;
 * a refuge offer is not evidence of occupancy, access, or arrival. */
export function protectedChill(chill: number, swimming: boolean, wetChill: number,
  protection: number): number {
  return (chill * (swimming ? 3 : 1) + wetChill) * (1 - protection);
}

export function protectedWarming(warming: number, protection: number): number {
  return warming + protection * 0.8;
}

export function coldAfterExchange(cold: number, chill: number, warming: number,
  coldRate: number): number {
  // Preserve the detailed system's exact operation order, including rounding.
  return Math.max(0, Math.min(100, cold + chill * coldRate - warming * coldRate));
}
