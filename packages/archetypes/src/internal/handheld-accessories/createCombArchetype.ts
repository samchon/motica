import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeComb } from "../../props/AutoMovieArchetypeComb";
import type { IGroomingPropDrawParams } from "./IGroomingPropDrawParams";
import { prepareGroomingPropDraw } from "./prepareGroomingPropDraw";

/** Build a pocket comb with its length along model `+Z`. */
export function createCombArchetype(
  params: Pick<
    IGroomingPropDrawParams,
    "id" | "length" | "width" | "mass" | "thickness"
  > = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeComb.Affordance,
  AutoMovieArchetypeComb.Dimension
> {
  const admitted = prepareGroomingPropDraw<AutoMovieArchetypeComb.Affordance>(
    "comb",
    params,
    seed,
  );
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  const length: number = d.length!;
  const width: number = d.width!;
  const thick: number = d.thickness ?? width;

  // A spine with a block of teeth under it; held sideways anywhere along the spine.
  builder.box(
    "spine",
    AutoMovieEngineVector3.create(thick, width * 0.4, length),
    AutoMovieEngineVector3.create(0, width * 0.8, length / 2),
    { color: "#3a3a3a" },
  );
  builder.box(
    "teeth",
    AutoMovieEngineVector3.create(thick * 0.6, width * 0.6, length),
    AutoMovieEngineVector3.create(0, width * 0.3, length / 2),
    { color: "#4a4a4a" },
  );
  builder.affordance({
    id: "grip",
    kind: "handle",
    symmetry: "half",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, width * 0.8, length / 2),
      AutoMovieEngineVector3.create(1, 0, 0),
      AutoMovieEngineVector3.create(0, 0, 1),
    ),
    extent: null,
    grip: "lateral",
    aperture: thick,
    length,
  });
  builder.affordance({
    id: "face",
    kind: "ledge",
    direction: "normal",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, 0, length / 2),
      AutoMovieEngineVector3.create(0, -1, 0),
      AutoMovieEngineVector3.create(0, 0, 1),
    ),
    extent: null,
    length,
  });
  return { success: true, value: builder.build(d.mass!) };
}
