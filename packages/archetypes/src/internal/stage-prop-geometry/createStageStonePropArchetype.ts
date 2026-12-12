import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeStageStoneProp } from "../../weapons/AutoMovieArchetypeStageStoneProp";
import { buildStageTokenConstruction } from "./buildStageTokenConstruction";
import { stageTokenSphere } from "./stageTokenSphere";

/** Stage stone silhouette. */
export function createStageStonePropArchetype(
  params: AutoMovieArchetypeStageStoneProp.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeStageStoneProp.Affordance,
  AutoMovieArchetypeStageStoneProp.Dimension
> {
  return buildStageTokenConstruction(
    "stone",
    params,
    seed,
    (builder, d, model) => stageTokenSphere(builder, d, "stone", model),
  );
}
