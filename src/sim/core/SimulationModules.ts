/**
 * Startup-only ablation policy for the detailed laboratory.
 * Register a module only when its real mutation paths are gated.
 * Core survival/physical rules are not optional modules.
 */
export const MODULE_IDS = ['localBarter', 'politicalDues', 'royalLeadership', 'directedGossip', 'electiveConversationNews'] as const;
export type ModuleId = (typeof MODULE_IDS)[number];
type ModuleDefinition = { readonly actions: readonly string[]; readonly requires: readonly ModuleId[] };
const MODULES: Readonly<Record<ModuleId, ModuleDefinition>> = {
  localBarter: { actions: ['trade'], requires: [] },
  // Render carries mandatory tax or tribute, never ordinary sharing or storage.
  politicalDues: { actions: ['render'], requires: [] },
  // Royal rule has no exclusive action verb; its institutional seams are gated.
  royalLeadership: { actions: [], requires: [] },
  // Deliberate judgement of third parties, not ordinary conversation or testimony.
  directedGossip: { actions: ['slander', 'praise'], requires: [] },
  // Ordinary non-protective stories only; talk itself is always available.
  electiveConversationNews: { actions: [], requires: [] },
};

/** Absence is the canonical full-game profile: keep its checkpoint shape. */
export function normalizeDisabledModules(input: unknown): readonly ModuleId[] | undefined {
  if (input === undefined) return undefined;
  if (!Array.isArray(input)) throw new TypeError('disabledModules must be an array');
  const disabled = new Set<ModuleId>();
  for (const id of input) {
    if (typeof id !== 'string' || !Object.hasOwn(MODULES, id)) {
      throw new TypeError('Unknown simulation module: ' + String(id));
    }
    const moduleId = id as ModuleId;
    if (disabled.has(moduleId)) throw new TypeError('Duplicate disabled simulation module: ' + id);
    disabled.add(moduleId);
  }
  for (const id of MODULE_IDS) {
    if (disabled.has(id)) continue;
    for (const required of MODULES[id].requires) {
      if (disabled.has(required)) throw new RangeError(id + ' requires ' + required);
    }
  }
  return disabled.size ? Object.freeze(MODULE_IDS.filter(id => disabled.has(id))) : undefined;
}

/** Non-action entry points and daily policies use the same startup profile. */
export function moduleEnabled(id: ModuleId, disabled: readonly ModuleId[] | undefined): boolean {
  return !disabled?.includes(id);
}

/** One action ownership contract for scoring, entry and execution. */
export function actionEnabled(action: string, disabled: readonly ModuleId[] | undefined): boolean {
  return !disabled || !disabled.some(id => MODULES[id].actions.includes(action));
}

/** Do not silently run an ungated compact/world-root motor with a lab profile. */
export function requireFullWorldProfile(input: unknown): void {
  if (normalizeDisabledModules(input)) throw new RangeError('Disabled modules are only supported by the standalone detailed laboratory');
}
