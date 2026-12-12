import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeTennisNet } from "../../sport/AutoMovieArchetypeTennisNet";
import { buildTennisCourtNet } from "./buildTennisCourtNet";
import { drawGoalBuild } from "./drawGoalBuild";

/** A tennis net with centre strap, sagging cord and post grips. */
export function createTennisNetArchetype(
  params: AutoMovieArchetypeTennisNet.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeTennisNet.Affordance,
  AutoMovieArchetypeTennisNet.Dimension
> {
  const admitted = drawGoalBuild<AutoMovieArchetypeTennisNet.Affordance>("tennisNet", params, seed);
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  buildTennisCourtNet(builder, d);
  return { success: true, value: builder.build(d.mass!) };
}
