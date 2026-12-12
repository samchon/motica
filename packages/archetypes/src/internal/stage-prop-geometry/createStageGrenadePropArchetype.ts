import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeStageGrenadeProp } from "../../weapons/AutoMovieArchetypeStageGrenadeProp";
import { PROJECTILE_FUZE } from "./PROJECTILE_FUZE";
import { buildStageTokenConstruction } from "./buildStageTokenConstruction";
import { stageTokenSphere } from "./stageTokenSphere";

/** Rounded period stage silhouette. */
export function createStageGrenadePropArchetype(
  params: AutoMovieArchetypeStageGrenadeProp.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeStageGrenadeProp.Affordance,
  AutoMovieArchetypeStageGrenadeProp.Dimension
> {
  return buildStageTokenConstruction(
    "grenade",
    params,
    seed,
    (builder, d, model) => {
      const top: number = d.length!;
      builder.rod(
        "fuze",
        d.diameter! * PROJECTILE_FUZE,
        AutoMovieEngineVector3.create(0, d.diameter!, 0),
        AutoMovieEngineVector3.create(0, top, 0),
        { color: "#3f4a3a" },
      );
      return stageTokenSphere(builder, d, "grenade", model);
    },
  );
}
