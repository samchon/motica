import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeStageLinkedProp } from "../../props/AutoMovieArchetypeStageLinkedProp";
import { buildStageShaftConstruction } from "./buildStageShaftConstruction";

/** Padded linked stage ornament. */
export function createStageLinkedPropArchetype(
  params: AutoMovieArchetypeStageLinkedProp.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeStageLinkedProp.Affordance,
  AutoMovieArchetypeStageLinkedProp.Dimension
> {
  return buildStageShaftConstruction(
    "linked",
    params,
    seed,
    0.5,
    (builder, height, shaftTop, shaftRadius) => {
      const pivot: IAutoMovieVector3 = AutoMovieEngineVector3.create(
        0,
        shaftTop,
        0,
      );
      const radius: number = 0.11 * height;
      const centre: IAutoMovieVector3 = AutoMovieEngineVector3.create(
        0,
        height - radius,
        0,
      );
      builder.rod("connector", 0.32 * shaftRadius, pivot, centre, {
        color: "#bca6df",
      });
      builder.ball("ornament", radius, centre, { color: "#968ccc" });

      // The hinge turns about frame-local +Y, which faces out of the stage outline.
      builder.affordance({
        id: "link",
        kind: "hinge",
        frame: AutoMovieArchetypeFrame.facing(
          pivot,
          AutoMovieEngineVector3.create(0, 0, 1),
          AutoMovieEngineVector3.create(1, 0, 0),
        ),
        extent: null,
        travel: 180,
        parts: ["connector", "ornament"],
      });
      builder.affordance({
        id: "end",
        kind: "surface",
        direction: "along",
        frame: AutoMovieArchetypeFrame.upright(
          AutoMovieEngineVector3.create(0, height, 0),
        ),
        extent: null,
        rides: "link",
      });
    },
  );
}
