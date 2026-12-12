import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetypeSandbag } from "../../architecture/AutoMovieArchetypeSandbag";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";

import { beginObstacleDraw } from "./beginObstacleDraw";
import { ledgeObstacleDraw } from "./ledgeObstacleDraw";

/** A filled sandbag with a low crossing surface and a grasp at each end. */
export function createSandbagArchetype(
  params: AutoMovieArchetypeSandbag.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeSandbag.Affordance,
  AutoMovieArchetypeSandbag.Dimension
> {
  const admitted = beginObstacleDraw<AutoMovieArchetypeSandbag.Affordance>("sandbag", "sandbag", "composite", params, seed, "soft");
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  const length: number = d.length!;
  const height: number = d.height!;
  const width: number = d.width!;
  builder.box(
    "sandbag",
    AutoMovieEngineVector3.create(length, height, width),
    AutoMovieEngineVector3.create(0, height / 2, width / 2),
    {
      color: "#b8a47a",
    },
  );
  ledgeObstacleDraw(builder, height, length, width, width / 2);

  // A bag is lifted by its two ends, a hand on each end's top edge; the grasp reads the bag's own collider for the width.
  for (const [id, sign] of [
    ["leftEnd", 1],
    ["rightEnd", -1],
  ] as const)
    builder.affordance({
      id,
      kind: "handle",
      symmetry: "none",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create((sign * length) / 2, height, width / 2),
        AutoMovieEngineVector3.create(0, 1, 0),
        AutoMovieEngineVector3.create(0, 0, 1),
      ),
      extent: null,
      grip: "power",
      length: width,
    });
  return { success: true, value: builder.build(d.mass!) };
}
