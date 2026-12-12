import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeStageBallProp } from "../../weapons/AutoMovieArchetypeStageBallProp";
import { buildStageTokenConstruction } from "./buildStageTokenConstruction";
import { stageTokenSphere } from "./stageTokenSphere";

/** Small round display token. */
export function createStageBallPropArchetype(
  params: AutoMovieArchetypeStageBallProp.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeStageBallProp.Affordance,
  AutoMovieArchetypeStageBallProp.Dimension
> {
  return buildStageTokenConstruction(
    "ball",
    params,
    seed,
    (builder, d, model) => stageTokenSphere(builder, d, "ball", model),
  );
}
