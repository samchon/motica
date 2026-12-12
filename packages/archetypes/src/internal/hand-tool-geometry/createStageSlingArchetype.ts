import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeStageSling } from "../../props/AutoMovieArchetypeStageSling";
import { slingThrowers } from "../handheld-accessories/slingThrowers";
import type { ILongImplementDrawParams } from "./ILongImplementDrawParams";

import { prepareLongImplementDraw } from "./prepareLongImplementDraw";

/** Inert sling prop with its original display pouch and hand contacts. */
export function createStageSlingArchetype(
  params: Pick<
    ILongImplementDrawParams,
    "id" | "length" | "shaftDiameter" | "pouchLength" | "pouchWidth" | "mass"
  > = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeStageSling.Affordance,
  AutoMovieArchetypeStageSling.Dimension
> {
  const admitted = prepareLongImplementDraw<"sling", AutoMovieArchetypeStageSling.Affordance>(
    "sling",
    params,
    seed,
  );
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  slingThrowers(builder, d);
  return { success: true, value: builder.build(d.mass) };
}
