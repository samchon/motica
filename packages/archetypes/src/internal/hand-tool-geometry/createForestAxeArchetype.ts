import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeForestAxe } from "../../props/AutoMovieArchetypeForestAxe";
import type { ILongImplementDrawParams } from "./ILongImplementDrawParams";

import { buildForestAxe } from "./buildForestAxe";
import { prepareLongImplementDraw } from "./prepareLongImplementDraw";

/** Forest axe with a shaft hold and a head-face marker. */
export function createForestAxeArchetype(
  params: Pick<
    ILongImplementDrawParams,
    "id" | "length" | "edge" | "headLength" | "headMass" | "mass"
  > = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeForestAxe.Affordance,
  AutoMovieArchetypeForestAxe.Dimension
> {
  const admitted = prepareLongImplementDraw<"forestAxe", AutoMovieArchetypeForestAxe.Affordance>(
    "forestAxe",
    params,
    seed,
  );
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  buildForestAxe(builder, d);
  return { success: true, value: builder.build(d.mass) };
}
