import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeStageCartridgeProp } from "../../weapons/AutoMovieArchetypeStageCartridgeProp";
import { buildStageTokenConstruction } from "./buildStageTokenConstruction";

/** Paper cylinder stage silhouette. */
export function createStageCartridgePropArchetype(
  params: AutoMovieArchetypeStageCartridgeProp.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeStageCartridgeProp.Affordance,
  AutoMovieArchetypeStageCartridgeProp.Dimension
> {
  return buildStageTokenConstruction(
    "cartridge",
    params,
    seed,
    (builder, d) => {
      const r: number = d.diameter! / 2;
      builder.rod(
        "paper",
        r,
        AutoMovieEngineVector3.create(0, 0, 0),
        AutoMovieEngineVector3.create(0, d.length!, 0),
        {
          color: "#d8cfb8",
        },
      );
      builder.affordance({
        id: "grip",
        kind: "handle",
        symmetry: "round",
        frame: AutoMovieArchetypeFrame.facing(
          AutoMovieEngineVector3.create(0, d.length! / 2, 0),
          AutoMovieEngineVector3.create(0, 0, -1),
          AutoMovieEngineVector3.create(0, 1, 0),
        ),
        extent: null,
        grip: "precision",
        aperture: d.diameter!,
      });
      builder.affordance({
        id: "end",
        kind: "surface",
        direction: "along",
        frame: AutoMovieArchetypeFrame.upright(
          AutoMovieEngineVector3.create(0, d.length!, 0),
        ),
        extent: null,
      });
      return builder.build(d.mass!);
    },
  );
}
