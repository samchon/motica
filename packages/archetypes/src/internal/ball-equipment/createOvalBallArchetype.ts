import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeOvalBall } from "../../sport/AutoMovieArchetypeOvalBall";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { BALL_BUILD_COLORS } from "./BALL_BUILD_COLORS";
import { contactsBallBuild } from "./contactsBallBuild";
import { drawBallBuild } from "./drawBallBuild";

/** A rugby or American football with a longitudinal axis and centre grip. */
export function createOvalBallArchetype(
  params: AutoMovieArchetypeOvalBall.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeOvalBall.Affordance,
  AutoMovieArchetypeOvalBall.Dimension
> {
  const kind: AutoMovieArchetypeOvalBall.Kind =
    params.kind === undefined ? "rugby" : params.kind;

  if (!AutoMovieArchetypeOvalBall.KINDS.includes(kind))
    return refuseArchetypeVariant("ovalBall", "kind", kind, { rugby: true, americanFootball: true });
  const prepared = drawBallBuild<AutoMovieArchetypeOvalBall.Affordance>(kind, params, seed, "composite", "soft");
  if (!prepared.success) return prepared;
  const { builder, d } = prepared.value;
  const diameter: number = d.diameter!;

  const radius: number = diameter / 2;
  const half: number = d.length! / 2 - radius;
  builder.rod(
    "ball",
    radius,
    AutoMovieEngineVector3.create(-half, radius, 0),
    AutoMovieEngineVector3.create(half, radius, 0),
    { color: BALL_BUILD_COLORS[kind], round: true },
  );
  contactsBallBuild(builder, diameter, diameter);
  return { success: true, value: builder.build(d.mass!) };
}
