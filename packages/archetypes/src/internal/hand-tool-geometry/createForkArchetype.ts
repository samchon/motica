import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeFork } from "../../props/AutoMovieArchetypeFork";
import { HAND_TOOL_DRAW_TINES } from "./HAND_TOOL_DRAW_TINES";
import type { IHandToolDrawParams } from "./IHandToolDrawParams";

import { handleHandToolDraw } from "./handleHandToolDraw";
import { prepareHandToolDraw } from "./prepareHandToolDraw";

/** Build a steel fork with its butt at Y zero and tines toward `+Y`. */
export function createForkArchetype(
  params: Pick<
    IHandToolDrawParams,
    "id" | "length" | "gripDiameter" | "mass"
  > = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeFork.Affordance,
  AutoMovieArchetypeFork.Dimension
> {
  const admitted = prepareHandToolDraw<"fork", AutoMovieArchetypeFork.Affordance>(
    "fork",
    params,
    seed,
  );
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  const length: number = d.length;
  const radius: number = d.gripDiameter / 2;

  const handle: number = length - HAND_TOOL_DRAW_TINES.length;
  handleHandToolDraw(builder, handle, radius, {
    steel: true,
    precision: true,
  });
  builder.box(
    "tines",
    AutoMovieEngineVector3.create(
      HAND_TOOL_DRAW_TINES.width,
      HAND_TOOL_DRAW_TINES.length,
      0.002,
    ),
    AutoMovieEngineVector3.create(
      0,
      handle + HAND_TOOL_DRAW_TINES.length / 2,
      0,
    ),
    { color: "#b9bcc0", surface: "steel" },
  );
  builder.affordance({
    id: "face",
    kind: "surface",
    direction: "along",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, length, 0),
      AutoMovieEngineVector3.create(0, 1, 0),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(d.mass, { rests: "steel" }) };
}
