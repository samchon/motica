import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetypeBollard } from "../../architecture/AutoMovieArchetypeBollard";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";

import { beginStreetFixtureDraw } from "./beginStreetFixtureDraw";
import { shaftStreetFixtureDraw } from "./shaftStreetFixtureDraw";
import type { AutoMovieArchetypeStreetFixture } from "../../architecture/AutoMovieArchetypeStreetFixture";

/** A ground-standing steel bollard with a shaft grip and a top surface. */
export function createBollardArchetype(
  params: Omit<AutoMovieArchetypeBollard.IParams, "model"> & Pick<AutoMovieArchetypeStreetFixture.IParams, "model"> = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeBollard.Affordance,
  AutoMovieArchetypeBollard.Dimension
> {
  const admitted = beginStreetFixtureDraw<AutoMovieArchetypeBollard.Affordance>("bollard", "bollard", "steel", params, seed);
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  const height: number = d.height!;
  const diameter: number = d.diameter!;
  builder.rod(
    "shaft",
    diameter / 2,
    AutoMovieEngineVector3.create(0, 0, 0),
    AutoMovieEngineVector3.create(0, height, 0),
    {
      color: "#e2b714",
      surface: "steel",
    },
  );
  shaftStreetFixtureDraw(builder, 0, height, diameter);
  builder.affordance({
    id: "top",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, height, 0),
    ),
    extent: null,
    width: diameter,
    depth: diameter,
  });
  return { success: true, value: builder.build(d.mass!, { rests: "steel" }) };
}
