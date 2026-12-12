import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetypeLampPost } from "../../architecture/AutoMovieArchetypeLampPost";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";

import { beginStreetFixtureDraw } from "./beginStreetFixtureDraw";
import { shaftStreetFixtureDraw } from "./shaftStreetFixtureDraw";

/** A lamp post with a ground base, upright grip and post-top luminaire. */
export function createLampPostArchetype(
  params: AutoMovieArchetypeLampPost.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeLampPost.Affordance,
  AutoMovieArchetypeLampPost.Dimension
> {
  const admitted = beginStreetFixtureDraw<AutoMovieArchetypeLampPost.Affordance>(
    "lampPost",
    "lamp post",
    "composite",
    params,
    seed,
    "metal",
  );
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  const height: number = d.height!;
  const diameter: number = d.diameter!;
  const foot: number = d.baseHeight!;
  const color: string = "#2f3236";
  builder.rod(
    "base",
    d.base! / 2,
    AutoMovieEngineVector3.create(0, 0, 0),
    AutoMovieEngineVector3.create(0, foot, 0),
    { color },
  );
  builder.rod(
    "shaft",
    diameter / 2,
    AutoMovieEngineVector3.create(0, foot, 0),
    AutoMovieEngineVector3.create(0, height, 0),
    { color },
  );
  builder.rod(
    "luminaire",
    d.head! / 2,
    AutoMovieEngineVector3.create(0, height, 0),
    AutoMovieEngineVector3.create(0, height + d.headHeight!, 0),
    { color: "#f4f1e0" },
  );
  shaftStreetFixtureDraw(builder, foot, height, diameter);
  return { success: true, value: builder.build(d.mass!) };
}
