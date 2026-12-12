import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBroom } from "../../props/AutoMovieArchetypeBroom";
import type { ILongImplementDrawParams } from "./ILongImplementDrawParams";

import { LONG_IMPLEMENT_DRAW_HEAD_WIDTH } from "./LONG_IMPLEMENT_DRAW_HEAD_WIDTH";
import { groundToolLongImplementDraw } from "./groundToolLongImplementDraw";
import { prepareLongImplementDraw } from "./prepareLongImplementDraw";

/** Broom with a low brushing head and a two-hand shaft. */
export function createBroomArchetype(
  params: Pick<
    ILongImplementDrawParams,
    "id" | "length" | "shaftDiameter" | "mass"
  > = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeBroom.Affordance,
  AutoMovieArchetypeBroom.Dimension
> {
  const admitted = prepareLongImplementDraw<"broom", AutoMovieArchetypeBroom.Affordance>(
    "broom",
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
      height: 0.08,
      depth: 0.05,
      color: "#c9a24a",
      density: 1,
    },
    { radius, top: d.length },
  );
  return { success: true, value: builder.build(d.mass) };
}
