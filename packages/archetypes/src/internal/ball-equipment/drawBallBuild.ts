import type {
  AutoMovieAcousticMaterial,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";

import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { AutoMovieArchetypeBall } from "../../sport/AutoMovieArchetypeBall";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { BALL_BUILD_BANDS } from "./BALL_BUILD_BANDS";
import { BALL_BUILD_UNITS } from "./BALL_BUILD_UNITS";
import type { BallBuildDrawMaterial } from "./BallBuildDrawMaterial";
import type { IBallBuildDrawResult } from "./IBallBuildDrawResult";

/**
 * Draw the selected shape profile in the original ball seed namespace. A
 * composite ball declares the acoustic class it sounds as when struck.
 */
export function drawBallBuild<Id extends AutoMovieArchetypeBall.Affordance>(
  kind: AutoMovieArchetypeBall.Kind,
  params: Readonly<Omit<AutoMovieArchetypeBall.IParams, "kind">>,
  seed: number | undefined,
  material: BallBuildDrawMaterial,
  acoustic?: AutoMovieAcousticMaterial,
): AutoMovieArchetype.IAdmission<IBallBuildDrawResult<Id>> {
  if (!Object.hasOwn(BALL_BUILD_BANDS, kind))
    return refuseArchetypeVariant("ball", "kind", kind, BALL_BUILD_BANDS);
  const errors: IAutoMovieArchetypeError[] = [];
  const drawBallBuild: AutoMovieArchetypeDrawSession<AutoMovieArchetypeBall.Dimension> =
    new AutoMovieArchetypeDrawSession("ball", BALL_BUILD_UNITS, seed, params, errors);
  const d: Partial<Record<AutoMovieArchetypeBall.Dimension, number>> =
    drawBallBuild.dimensions(BALL_BUILD_BANDS[kind], BALL_BUILD_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    Id,
    AutoMovieArchetypeBall.Dimension
  > = new AutoMovieArchetypeBuilder({
    material,
    acoustic,
    id: params.id,
    name: kind === "puck" ? "puck" : `${kind} ball`,
    draw: drawBallBuild,
  });
  return { success: true, value: { builder, d } };
}
