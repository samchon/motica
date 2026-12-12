

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeCostumeGreave } from "../../weapons/AutoMovieArchetypeCostumeGreave";
import { buildCostumeConstruction } from "./buildCostumeConstruction";
import { limbArmourCells } from "./limbArmourCells";

/** Worn lower-leg costume. */
export function createCostumeGreaveArchetype(
  params: AutoMovieArchetypeCostumeGreave.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeCostumeGreave.Affordance,
  AutoMovieArchetypeCostumeGreave.Dimension
> {
  return buildCostumeConstruction("greave", params, seed, limbArmourCells);
}
