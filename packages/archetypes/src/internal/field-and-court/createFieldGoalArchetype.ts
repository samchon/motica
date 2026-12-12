import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFieldGoal } from "../../sport/AutoMovieArchetypeFieldGoal";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { FIELD_GOAL_KINDS } from "./FIELD_GOAL_KINDS";
import { buildRectangularGoal } from "./buildRectangularGoal";
import { drawGoalBuild } from "./drawGoalBuild";

/** A rectangular field, court or ice goal with a scoring opening. */
export function createFieldGoalArchetype(
  params: AutoMovieArchetypeFieldGoal.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeFieldGoal.Affordance,
  AutoMovieArchetypeFieldGoal.Dimension
> {
  const kind: AutoMovieArchetypeFieldGoal.Kind =
    params.kind === undefined ? "footballGoal" : params.kind;
  if (!FIELD_GOAL_KINDS.includes(kind))
    return refuseArchetypeVariant(
      "goal",
      "kind",
      kind,
      Object.fromEntries(FIELD_GOAL_KINDS.map((name) => [name, true])),
    );

  const admitted = drawGoalBuild<AutoMovieArchetypeFieldGoal.Affordance>(kind, params, seed);
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  buildRectangularGoal(
    builder,
    d,
    kind === "iceHockeyGoal" || kind === "lacrosseGoal",
  );
  return { success: true, value: builder.build(d.mass!) };
}
