import type { AutoMovieArchetypeObstacle } from "../../architecture/AutoMovieArchetypeObstacle";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { OBSTACLE_PRODUCERS } from "./OBSTACLE_PRODUCERS";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";

/** Read a saved obstacle recipe and call the corresponding fixed producer. */
export function createObstacleArchetype(
  params: AutoMovieArchetypeObstacle.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeObstacle.Affordance,
  AutoMovieArchetypeObstacle.Dimension
> {
  const kind: AutoMovieArchetypeObstacle.Kind = params.kind;
  if (!Object.hasOwn(OBSTACLE_PRODUCERS, kind))
    return refuseArchetypeVariant("obstacle", "kind", kind, OBSTACLE_PRODUCERS);
  return OBSTACLE_PRODUCERS[kind](params, seed);
}
