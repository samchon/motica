

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeCostumeGauntlet } from "../../weapons/AutoMovieArchetypeCostumeGauntlet";
import { buildCostumeConstruction } from "./buildCostumeConstruction";
import { limbArmourCells } from "./limbArmourCells";

/** Worn gauntlet costume. */
export function createCostumeGauntletArchetype(
  params: AutoMovieArchetypeCostumeGauntlet.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeCostumeGauntlet.Affordance,
  AutoMovieArchetypeCostumeGauntlet.Dimension
> {
  return buildCostumeConstruction("gauntlet", params, seed, limbArmourCells);
}
