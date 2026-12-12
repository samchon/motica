import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineQuaternion,
} from "@automovie/engine";
import type { IAutoMovieMotionError, IAutoMovieQuaternion, IAutoMovieResult } from "@automovie/interface";

import type { Endpoint } from "./Endpoint";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Require the rectangle level: its farthest corner within a rigid contact's
 * press of its centre's height, `hypot(x, z) sin(tilt)`.
 */
export function prepareCheckLevel(
  endpoint: Pick<Endpoint, "axis" | "x" | "z">,
): (rotation: IAutoMovieQuaternion, t: number) => IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  const radius: number = Math.hypot(endpoint.x, endpoint.z);
  return (rotation: IAutoMovieQuaternion, t: number): IAutoMovieResult<undefined, IAutoMovieMotionError, null> => {
    const up: number = AutoMovieEngineQuaternion.rotateVector(rotation, {
      x: 0,
      y: 1,
      z: 0,
    }).y;
    const tilt: number = Math.sqrt(Math.max(0, 1 - up * up));
    if (up <= 0 || radius * tilt > AutoMovieEngineFilmTolerance.RIGID)
      return refuseHumanMotion({
        kind: "base",
        axis: endpoint.axis,
        value: t,
        feasible: null,
        reason: "A support rectangle is tilted",
        fix: "Keep both support rectangles level through the crossing",
      }, t);
    return { success: true, value: undefined };
  };
}
