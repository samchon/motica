import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeStageMaceProp } from "../../props/AutoMovieArchetypeStageMaceProp";
import { buildStageShaftConstruction } from "./buildStageShaftConstruction";

/** Padded round-headed stage prop. */
export function createStageMacePropArchetype(
  params: AutoMovieArchetypeStageMaceProp.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeStageMaceProp.Affordance,
  AutoMovieArchetypeStageMaceProp.Dimension
> {
  return buildStageShaftConstruction(
    "mace",
    params,
    seed,
    0.8,
    (builder, height) => {
      const radius: number = 0.115 * height;
      builder.ball(
        "ornament",
        radius,
        AutoMovieEngineVector3.create(0, height - radius, 0),
        {
          color: "#968ccc",
        },
      );
    },
  );
}
