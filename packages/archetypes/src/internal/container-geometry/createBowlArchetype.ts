import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBowl } from "../../props/AutoMovieArchetypeBowl";
import { bowlVesselConstruction } from "./bowlVesselConstruction";

/** Build an open ceramic bowl resting on its floor at model Y zero. */
export function createBowlArchetype(
  params: AutoMovieArchetypeBowl.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeBowl.Affordance,
  AutoMovieArchetypeBowl.Dimension
> {
  return bowlVesselConstruction(params, seed);
}
