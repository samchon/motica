import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeStageHammerProp } from "../../props/AutoMovieArchetypeStageHammerProp";
import { buildStageShaftConstruction } from "./buildStageShaftConstruction";

/** Padded offset stage hammer. */
export function createStageHammerPropArchetype(
  params: AutoMovieArchetypeStageHammerProp.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeStageHammerProp.Affordance,
  AutoMovieArchetypeStageHammerProp.Dimension
> {
  return buildStageShaftConstruction(
    "offsetHammer",
    params,
    seed,
    0.8,
    (builder, height) => {
      const width: number = 0.24 * height;
      const centre: number = 0.06 * height;
      builder.box(
        "ornament",
        AutoMovieEngineVector3.create(width, 0.2 * height, 0.095 * height),
        AutoMovieEngineVector3.create(centre, 0.9 * height, 0),
        { color: "#968ccc" },
      );
      builder.affordance({
        id: "face",
        kind: "surface",
        direction: "normal",
        frame: AutoMovieArchetypeFrame.facing(
          AutoMovieEngineVector3.create(centre + width / 2, 0.9 * height, 0),
          AutoMovieEngineVector3.create(1, 0, 0),
          AutoMovieEngineVector3.create(0, 0, 1),
        ),
        extent: null,
      });
    },
  );
}
