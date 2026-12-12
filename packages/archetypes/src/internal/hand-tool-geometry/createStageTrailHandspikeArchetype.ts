import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeStageTrailHandspike } from "../../props/AutoMovieArchetypeStageTrailHandspike";
import type { ILongImplementDrawParams } from "./ILongImplementDrawParams";

import { buildTrailHandspikeFieldImplement } from "./buildTrailHandspikeFieldImplement";
import { prepareLongImplementDraw } from "./prepareLongImplementDraw";

/** Inert handspike display prop with a shaft hold and an end marker. */
export function createStageTrailHandspikeArchetype(
  params: Pick<ILongImplementDrawParams, "id" | "length" | "mass"> = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeStageTrailHandspike.Affordance,
  AutoMovieArchetypeStageTrailHandspike.Dimension
> {
  const admitted = prepareLongImplementDraw<"trailHandspike", AutoMovieArchetypeStageTrailHandspike.Affordance>(
    "trailHandspike",
    params,
    seed,
  );
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  buildTrailHandspikeFieldImplement(builder, d.length);
  return { success: true, value: builder.build(d.mass) };
}
