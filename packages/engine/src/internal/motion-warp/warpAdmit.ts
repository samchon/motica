import type { IAutoMovieMotionWarp } from "@automovie/interface";

import { AutoMovieEngineVector3 } from "../../math/AutoMovieEngineVector3";
import type { AutoMovieEngineMotionWarp } from "../../motion/AutoMovieEngineMotionWarp";

/**
 * Admit a landing correction within its stretch and turn limits.
 */
export function warpAdmit(
  warp: IAutoMovieMotionWarp.IDisplacement,
  travel: number,
  limits: AutoMovieEngineMotionWarp.IAdmitLimits,
): AutoMovieEngineMotionWarp.IAdmission {
  const asked: number = AutoMovieEngineVector3.length(warp.translation);
  const reach: number = limits.stretch * travel;
  if (asked > reach)
    return refused("stretch", asked, reach, "m", "Reduce the translation or increase the allowed stretch.");
  const turn: number = Math.abs(warp.yaw);
  if (turn > limits.turn)
    return refused("turn", turn, limits.turn, "deg", "Reduce the turn or increase the permitted angle.");
  return { success: true, value: warp };

  function refused(
    cause: "stretch" | "turn",
    asked: number,
    limit: number,
    unit: string,
    fix: string,
  ): AutoMovieEngineMotionWarp.IAdmission {
    return {
      success: false,
      value: { translation: { x: 0, y: 0, z: 0 }, yaw: 0 },
      errors: [{
        domain: "constraint",
        kind: "range",
        severity: "error",
        cause,
        axis: cause,
        path: `$input.limits.${cause}`,
        value: asked,
        asked,
        limit,
        expected: `A correction no greater than ${limit} ${unit}.`,
        reason: `The requested ${cause} of ${asked} ${unit} exceeds the permitted correction.`,
        feasible: { kind: "range", minimum: 0, maximum: limit, unit },
        fix,
      }],
    };
  }
}
