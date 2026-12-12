import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeSpoon } from "../../props/AutoMovieArchetypeSpoon";
import { HAND_TOOL_DRAW_BOWL } from "./HAND_TOOL_DRAW_BOWL";
import type { IHandToolDrawParams } from "./IHandToolDrawParams";

import { handleHandToolDraw } from "./handleHandToolDraw";
import { prepareHandToolDraw } from "./prepareHandToolDraw";

/** Build a steel spoon from a cylindrical handle and a flat bowl proxy. */
export function createSpoonArchetype(
  params: Pick<
    IHandToolDrawParams,
    "id" | "length" | "gripDiameter" | "mass"
  > = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeSpoon.Affordance,
  AutoMovieArchetypeSpoon.Dimension
> {
  const admitted = prepareHandToolDraw<"spoon", AutoMovieArchetypeSpoon.Affordance>(
    "spoon",
    params,
    seed,
  );
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  const length: number = d.length;
  const radius: number = d.gripDiameter / 2;

  const handle: number = length - 2 * HAND_TOOL_DRAW_BOWL;
  handleHandToolDraw(builder, handle, radius, {
    steel: true,
    precision: true,
  });

  // The bowl is a disc on the handle's end whose far rim is the spoon's drawn length.
  const centre: number = length - HAND_TOOL_DRAW_BOWL;
  builder.rod(
    "bowl",
    HAND_TOOL_DRAW_BOWL,
    AutoMovieEngineVector3.create(0, centre, -0.001),
    AutoMovieEngineVector3.create(0, centre, 0.001),
    { color: "#b9bcc0", surface: "steel" },
  );
  builder.affordance({
    id: "face",
    kind: "surface",
    direction: "normal",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, centre, 0.001),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(d.mass, { rests: "steel" }) };
}
