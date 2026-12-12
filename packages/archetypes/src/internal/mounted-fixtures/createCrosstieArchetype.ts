import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetypeCrosstie } from "../../architecture/AutoMovieArchetypeCrosstie";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";

import { beginObstacleDraw } from "./beginObstacleDraw";
import { ledgeObstacleDraw } from "./ledgeObstacleDraw";

/**
 * A timber railway crosstie with its upper face and forward edge available to a
 * stepping act.
 */
export function createCrosstieArchetype(
  params: AutoMovieArchetypeCrosstie.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeCrosstie.Affordance,
  AutoMovieArchetypeCrosstie.Dimension
> {
  const admitted = beginObstacleDraw<AutoMovieArchetypeCrosstie.Affordance>("crosstie", "railway crosstie", "wood", params, seed);
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  const length: number = d.length!;
  const height: number = d.height!;
  const width: number = d.width!;
  builder.box(
    "crosstie",
    AutoMovieEngineVector3.create(length, height, width),
    AutoMovieEngineVector3.create(0, height / 2, width / 2),
    {
      color: "#5b4636",
    },
  );
  ledgeObstacleDraw(builder, height, length, width, width / 2);
  return { success: true, value: builder.build(d.mass!) };
}
