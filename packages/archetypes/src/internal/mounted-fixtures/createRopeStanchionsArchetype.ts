import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetypeRopeStanchions } from "../../architecture/AutoMovieArchetypeRopeStanchions";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { ROPE_STANCHIONS_BASE_THICKNESS } from "../street-fixtures/ROPE_STANCHIONS_BASE_THICKNESS";

import { beginObstacleDraw } from "./beginObstacleDraw";

/**
 * Two freestanding stanchions with grip frames on their shafts and the rope
 * between them.
 */
export function createRopeStanchionsArchetype(
  params: AutoMovieArchetypeRopeStanchions.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeRopeStanchions.Affordance,
  AutoMovieArchetypeRopeStanchions.Dimension
> {
  const admitted = beginObstacleDraw<AutoMovieArchetypeRopeStanchions.Affordance>(
    "ropeAndPosts",
    "rope and posts",
    "composite",
    params,
    seed,
    "metal",
  );
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  const length: number = d.length!;
  const height: number = d.height!;
  const r: number = d.post! / 2;
  const z: number = d.base! / 2;
  const hang: number = height - d.ropeDiameter! / 2;
  for (const [id, sign] of [
    ["leftPost", 1],
    ["rightPost", -1],
  ] as const) {
    const x: number = (sign * length) / 2;
    builder.rod(
      `${id}-base`,
      d.base! / 2,
      AutoMovieEngineVector3.create(x, 0, z),
      AutoMovieEngineVector3.create(x, ROPE_STANCHIONS_BASE_THICKNESS, z),
      {
        color: "#55595f",
      },
    );
    builder.rod(
      `${id}-post`,
      r,
      AutoMovieEngineVector3.create(x, ROPE_STANCHIONS_BASE_THICKNESS, z),
      AutoMovieEngineVector3.create(x, height, z),
      {
        color: "#c9a845",
      },
    );
    builder.affordance({
      id,
      kind: "bar",
      symmetry: "round",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(x, height / 2, z),
        AutoMovieEngineVector3.create(0, 0, 1),
        AutoMovieEngineVector3.create(0, 1, 0),
      ),
      extent: null,
      grip: "power",
      aperture: d.post!,
      length: height,
    });
  }
  builder.rod(
    "rope",
    d.ropeDiameter! / 2,
    AutoMovieEngineVector3.create(-length / 2 + r, hang, z),
    AutoMovieEngineVector3.create(length / 2 - r, hang, z),
    {
      color: "#8a1c2b",
    },
  );
  builder.affordance({
    id: "rope",
    kind: "bar",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, hang, z),
      AutoMovieEngineVector3.create(0, 1, 0),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    grip: "power",
    aperture: d.ropeDiameter!,
    length: length - d.post!,
  });
  return { success: true, value: builder.build(d.mass!) };
}
