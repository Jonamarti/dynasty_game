/** Shared localized descriptions for research and transmission of technology. */
import { t, aNoun } from '../../i18n/i18n.ts';
import { BUILDINGS } from '../entities/Building.ts';
import { RECIPES } from '../entities/Recipe.ts';
import type { Tech } from './Tech.ts';

/**
 * What proving this hands the player, in words, or null if it is a quiet one.
 *
 * The owner's report was that finishing cordage appeared to do nothing: no new
 * button, no new line, and the tech web still advertising the prototype cost.
 * Two of those are interface bugs and this is the third — the moment a
 * technology arrives is the moment to say what it is *for*, and for the ones
 * that unlock neither a building nor a recipe there is still `TECH_EFFECTS`.
 */
/** A technology's name inside a sentence: lower case, in the player's language. */
export function techWord(def: { label: string }): string {
  return t(def.label).toLowerCase();
}

export function unlockedBy(tech: Tech): string | null {
  const parts: string[] = [];
  for (const def of Object.values(BUILDINGS)) {
    if (def.requiresTech === tech) parts.push(t('build {thing}', { thing: aNoun(def.label.toLowerCase()) }));
  }
  for (const recipe of Object.values(RECIPES)) {
    if (recipe.tech === tech) parts.push(t('make {thing}', { thing: aNoun(recipe.label.toLowerCase()) }));
  }
  return parts.length > 0 ? parts.join(t(', and ')) : null;
}

