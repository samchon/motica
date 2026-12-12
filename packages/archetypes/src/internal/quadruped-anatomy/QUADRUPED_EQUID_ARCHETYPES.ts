import { DONKEY_ARCHETYPE } from "./DONKEY_ARCHETYPE";
import { HORSE_PROFILE } from "./HORSE_PROFILE";
import { MULE_RECIPE_ARCHETYPE } from "./MULE_RECIPE_ARCHETYPE";
import { PONY_RECIPE_ARCHETYPE } from "./PONY_RECIPE_ARCHETYPE";

/**
 * The archetype ids of the four equids, whose distal limb joints the equine
 * clinical studies measure (`readEquineJointLimits`).
 */
export const QUADRUPED_EQUID_ARCHETYPES: readonly string[] = [
  HORSE_PROFILE.archetype,
  PONY_RECIPE_ARCHETYPE,
  DONKEY_ARCHETYPE,
  MULE_RECIPE_ARCHETYPE,
];
