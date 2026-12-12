import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeBunkBed } from "../../furniture/AutoMovieArchetypeBunkBed";
import { bunkBedConstruction } from "./bunkBedConstruction";

/** Build a bunk bed with two 0.90 by 2.00 metre mattresses. */
export function createBunkBedArchetype(
  params: AutoMovieArchetypeBunkBed.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeBunkBed.Affordance,
  AutoMovieArchetypeBunkBed.Dimension
> {
  return bunkBedConstruction(params, seed);
}
