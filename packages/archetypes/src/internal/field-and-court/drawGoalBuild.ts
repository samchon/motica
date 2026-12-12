import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";

import "@automovie/engine";

import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import type { AutoMovieArchetypeGoal } from "../../sport/AutoMovieArchetypeGoal";
import { GOAL_BANDS } from "../sport-implements/GOAL_BANDS";
import { GOAL_BUILD_NAMES } from "./GOAL_BUILD_NAMES";
import { GOAL_BUILD_NETS } from "./GOAL_BUILD_NETS";
import { GOAL_BUILD_UNITS } from "./GOAL_BUILD_UNITS";
import type { IGoalBuildDrawResult } from "./IGoalBuildDrawResult";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * Draw the supplied profile with its original goal seed and prepare a
 * builder.
 */
export function drawGoalBuild<Id extends AutoMovieArchetypeGoal.Affordance>(
  kind: AutoMovieArchetypeGoal.Kind,
  params: Readonly<Omit<AutoMovieArchetypeGoal.IParams, "kind">>,
  seed: number | undefined,
): AutoMovieArchetype.IAdmission<IGoalBuildDrawResult<Id>> {
  if (!Object.hasOwn(GOAL_BANDS, kind))
    return refuseArchetypeVariant("goal", "kind", kind, GOAL_BANDS);
  const errors: IAutoMovieArchetypeError[] = [];
  const drawGoalBuild: AutoMovieArchetypeDrawSession<AutoMovieArchetypeGoal.Dimension> =
    new AutoMovieArchetypeDrawSession("goal", GOAL_BUILD_UNITS, seed, params, errors);
  const net: AutoMovieArchetypeDrawSession.IModel<
    AutoMovieArchetypeGoal.Net,
    AutoMovieArchetypeGoal.Dimension
  > = drawGoalBuild.model("net", params.net, GOAL_BUILD_NETS[kind]);
  const d: Partial<Record<AutoMovieArchetypeGoal.Dimension, number>> = {
    ...drawGoalBuild.dimensions(GOAL_BANDS[kind], GOAL_BANDS),
    ...net.figures,
  };
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    Id,
    AutoMovieArchetypeGoal.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "metal",
    id: params.id,
    name:
      net.name === undefined ? GOAL_BUILD_NAMES[kind] : `${net.name}'s ${GOAL_BUILD_NAMES[kind]}`,
    draw: drawGoalBuild,
  });
  return { success: true, value: { builder, d } };
}
