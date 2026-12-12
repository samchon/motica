import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeTissue } from "../../props/AutoMovieArchetypeTissue";
import type { IGroomingPropDrawParams } from "./IGroomingPropDrawParams";
import { prepareGroomingPropDraw } from "./prepareGroomingPropDraw";

/** Build a flat tissue centred in the XZ plane with its bottom at Y zero. */
export function createTissueArchetype(
  params: Pick<
    IGroomingPropDrawParams,
    "id" | "length" | "width" | "mass" | "thickness"
  > = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeTissue.Affordance,
  AutoMovieArchetypeTissue.Dimension
> {
  const admitted = prepareGroomingPropDraw<AutoMovieArchetypeTissue.Affordance>(
    "tissue",
    params,
    seed,
  );
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  const length: number = d.length!;
  const width: number = d.width!;
  const thick: number = d.thickness ?? width;

  builder.box(
    "sheet",
    AutoMovieEngineVector3.create(width, thick, length),
    AutoMovieEngineVector3.create(0, thick / 2, 0),
    { color: "#f6f4f0" },
  );
  builder.affordance({
    id: "grip",
    kind: "handle",
    symmetry: "none",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, thick / 2, 0),
    ),
    extent: null,
    grip: "precision",
    aperture: thick,
  });
  builder.affordance({
    id: "face",
    kind: "surface",
    direction: "normal",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, thick, 0),
    ),
    extent: null,
    width,
    depth: length,
  });
  return { success: true, value: builder.build(d.mass!) };
}
