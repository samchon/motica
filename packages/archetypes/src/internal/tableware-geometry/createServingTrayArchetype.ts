import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeServingTray } from "../../props/AutoMovieArchetypeServingTray";
import { servingTrayTrayConstruction } from "./servingTrayTrayConstruction";

/**
 * A low serving tray with a real floor and side grips at its short ends, a
 * flat-hand hold under its centre and a glass socket on its floor.
 */
export function createServingTrayArchetype(
  params: AutoMovieArchetypeServingTray.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeServingTray.Affordance,
  AutoMovieArchetypeServingTray.Dimension
> {
  return servingTrayTrayConstruction(params, seed);
}
