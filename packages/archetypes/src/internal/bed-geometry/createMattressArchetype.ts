import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeMattress } from "../../furniture/AutoMovieArchetypeMattress";
import { platformBedConstruction } from "./platformBedConstruction";

/** Build a mattress resting directly on the floor. */
export function createMattressArchetype(
  params: AutoMovieArchetypeMattress.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeMattress.Affordance,
  AutoMovieArchetypeMattress.Dimension
> {
  return platformBedConstruction("mattress", params, seed);
}
