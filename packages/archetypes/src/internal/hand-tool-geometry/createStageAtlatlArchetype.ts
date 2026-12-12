import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeStageAtlatl } from "../../props/AutoMovieArchetypeStageAtlatl";
import { atlatlThrowers } from "../handheld-accessories/atlatlThrowers";
import type { ILongImplementDrawParams } from "./ILongImplementDrawParams";

import { prepareLongImplementDraw } from "./prepareLongImplementDraw";

/** Inert atlatl prop with its original display grip and end locator. */
export function createStageAtlatlArchetype(
  params: Pick<
    ILongImplementDrawParams,
    "id" | "length" | "width" | "spurSetback" | "gripSetback" | "mass"
  > = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeStageAtlatl.Affordance,
  AutoMovieArchetypeStageAtlatl.Dimension
> {
  const admitted = prepareLongImplementDraw<"atlatl", AutoMovieArchetypeStageAtlatl.Affordance>(
    "atlatl",
    params,
    seed,
  );
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  atlatlThrowers(builder, d);
  return { success: true, value: builder.build(d.mass) };
}
