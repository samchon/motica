import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeMop } from "../../props/AutoMovieArchetypeMop";
import type { ILongImplementDrawParams } from "./ILongImplementDrawParams";

import { LONG_IMPLEMENT_DRAW_HEAD_WIDTH } from "./LONG_IMPLEMENT_DRAW_HEAD_WIDTH";
import { MOP_PAD } from "./MOP_PAD";
import { groundToolLongImplementDraw } from "./groundToolLongImplementDraw";
import { prepareLongImplementDraw } from "./prepareLongImplementDraw";

/** Mop with a wide pad and a two-hand shaft. */
export function createMopArchetype(
  params: Pick<
    ILongImplementDrawParams,
    "id" | "length" | "shaftDiameter" | "mass"
  > = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeMop.Affordance,
  AutoMovieArchetypeMop.Dimension
> {
  const admitted = prepareLongImplementDraw<"mop", AutoMovieArchetypeMop.Affordance>(
    "mop",
    params,
    seed,
  );
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  const radius: number = d.shaftDiameter / 2;

  groundToolLongImplementDraw(
    builder,
    {
      width: LONG_IMPLEMENT_DRAW_HEAD_WIDTH,
      height: MOP_PAD,
      depth: 0.12,
      color: "#c9a24a",
      density: 1,
    },
    { radius, top: d.length },
  );

  // An upper hand and a lower hand push in distinct places on one shaft, at
  // 0.73 and 0.53 of the clear shaft above the pad (a two-handed push).
  for (const [id, share] of [
    ["upperGrip", 0.73],
    ["lowerGrip", 0.53],
  ] as const)
    builder.affordance({
      id,
      kind: "handle",
      symmetry: "round",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(0, MOP_PAD + share * (d.length - MOP_PAD), 0),
        AutoMovieEngineVector3.create(0, 0, -1),
        AutoMovieEngineVector3.create(0, 1, 0),
      ),
      extent: null,
      grip: "power",
      aperture: 2 * radius,
    });
  return { success: true, value: builder.build(d.mass) };
}
