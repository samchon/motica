import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetypeSignPost } from "../../architecture/AutoMovieArchetypeSignPost";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";

import { beginStreetFixtureDraw } from "./beginStreetFixtureDraw";
import type { AutoMovieArchetypeStreetFixture } from "../../architecture/AutoMovieArchetypeStreetFixture";

/** An upright square post carrying a STOP sign blank above its grip span. */
export function createSignPostArchetype(
  params: Omit<AutoMovieArchetypeSignPost.IParams, "model"> & Pick<AutoMovieArchetypeStreetFixture.IParams, "model"> = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeSignPost.Affordance,
  AutoMovieArchetypeSignPost.Dimension
> {
  const admitted = beginStreetFixtureDraw<AutoMovieArchetypeSignPost.Affordance>(
    "signPost",
    "sign post",
    "composite",
    params,
    seed,
    "metal",
  );
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  const bottom: number = d.height!;
  const size: number = d.head!;
  const side: number = d.diameter!;
  builder.box(
    "post",
    AutoMovieEngineVector3.create(side, bottom + size, side),
    AutoMovieEngineVector3.create(0, (bottom + size) / 2, 0),
    {
      color: "#9aa1a8",
    },
  );
  // The R1-1 blank is a regular octagon with flats at its top, bottom and
  // sides: its corners lie at 22.5° + k·45° on the circumradius
  // size / (2 cos 22.5°), so the across-flats size is `size`.
  const centre: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    0,
    bottom + size / 2,
    side / 2 + BLANK_THICKNESS / 2,
  );
  const radius: number = size / (2 * Math.cos(Math.PI / 8));
  builder.convex(
    "sign",
    [-1, 1].flatMap((face: number): IAutoMovieVector3[] =>
      Array.from({ length: 8 }, (_: unknown, k: number): IAutoMovieVector3 =>
        AutoMovieEngineVector3.create(
          radius * Math.cos(Math.PI / 8 + (k * Math.PI) / 4),
          radius * Math.sin(Math.PI / 8 + (k * Math.PI) / 4),
          (face * BLANK_THICKNESS) / 2,
        ),
      ),
    ),
    centre,
    { color: "#c8102e" },
  );
  builder.affordance({
    id: "face",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(
        0,
        centre.y,
        centre.z + BLANK_THICKNESS / 2,
      ),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    width: size,
    depth: size,
    // The blank's octagon in the face's own XZ plane, so graphics stop at
    // its cut corners.
    outline: Array.from(
      { length: 8 },
      (_: unknown, k: number): IAutoMovieVector3 =>
        AutoMovieEngineVector3.create(
          radius * Math.cos(Math.PI / 8 + (k * Math.PI) / 4),
          0,
          radius * Math.sin(Math.PI / 8 + (k * Math.PI) / 4),
        ),
    ),
  });
  builder.affordance({
    id: "post",
    kind: "bar",
    symmetry: "half",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, bottom / 2, 0),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(0, 1, 0),
    ),
    extent: null,
    grip: "power",
    aperture: side,
    length: bottom,
  });
  return { success: true, value: builder.build(d.mass!) };
}

/**
 * The estimated thickness of the sign blank, metres.
 */
const BLANK_THICKNESS: number = 0.003;
