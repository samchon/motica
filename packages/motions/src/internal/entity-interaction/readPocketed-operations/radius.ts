import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPrecisionDeck,
  IAutoMoviePhysicalSegment,
  IAutoMoviePhysicalShape,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * A ball's sphere radius, metres.
 */
export function radius(
  ball: IAutoMovieMotionHumanPrecisionDeck.IRigid,
  axis: string,
): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  const segment: IAutoMoviePhysicalSegment | undefined =
    ball.profile.segments[0];
  const sphere: IAutoMoviePhysicalShape | undefined = segment?.shapes.find(
    (shape: IAutoMoviePhysicalShape): boolean => shape.kind === "sphere",
  );
  if (sphere?.kind !== "sphere")
    return refuseHumanMotion({
      kind: "parameter",
      axis,
      value: ball.id,
      reason: `Ball ${ball.id} needs a sphere shape`,
      fix: "Give the ball its sphere collider.",
    });
  return { success: true, value: sphere.radius };
}
