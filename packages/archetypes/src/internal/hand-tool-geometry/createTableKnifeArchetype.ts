import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeTableKnife } from "../../props/AutoMovieArchetypeTableKnife";
import { HAND_TOOL_DRAW_KNIFE_THICKNESS } from "./HAND_TOOL_DRAW_KNIFE_THICKNESS";

import { handleHandToolDraw } from "./handleHandToolDraw";
import { prepareHandToolDraw } from "./prepareHandToolDraw";

/** Build a table knife with its butt at the origin and blade toward `+Y`. */
export function createTableKnifeArchetype(
  params: AutoMovieArchetypeTableKnife.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeTableKnife.Affordance,
  AutoMovieArchetypeTableKnife.Dimension
> {
  const admitted = prepareHandToolDraw<"knife", AutoMovieArchetypeTableKnife.Affordance>(
    "knife",
    params,
    seed,
  );
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  const length: number = d.length!;
  const radius: number = d.gripDiameter / 2;

  const handle: number = length - d.blade!;
  handleHandToolDraw(builder, handle, radius, { precision: true });

  // The blade beyond the handle, its spine toward -Z and its edge toward +Z.
  const width: number = d.bladeWidth!;
  builder.box(
    "blade",
    AutoMovieEngineVector3.create(
      width * HAND_TOOL_DRAW_KNIFE_THICKNESS,
      d.blade!,
      width,
    ),
    AutoMovieEngineVector3.create(0, handle + d.blade! / 2, 0),
    { color: "#b9bcc0" },
  );
  builder.affordance({
    id: "face",
    kind: "ledge",
    direction: "normal",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, handle + d.blade! / 2, width / 2),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(0, 1, 0),
    ),
    extent: null,
    length: d.blade!,
  });
  return { success: true, value: builder.build(d.mass!) };
}
