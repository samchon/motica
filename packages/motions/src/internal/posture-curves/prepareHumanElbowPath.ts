import type {
  IAutoMovieMotionHumanBend,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBend } from "../../authoring/AutoMovieMotionHumanBend";
import type { IPrepareHumanAdaptiveKnotsKnots } from "./IPrepareHumanAdaptiveKnotsKnots";
import { prepareHumanAdaptiveKnots } from "./prepareHumanAdaptiveKnots";

/**
 * Interpolate observed elbow hints while the hand keeps its exact goal.
 * Parameter end: The path's end, seconds from its start.
 * Parameter events: The seconds a knot is required at.
 * Parameter arm: The body, the arm and the fallback.
 * Parameter request: The posture, the wrist and the hand's rotation at a
 * second.
 * Returns: The elbow hint at a second.
 */
export function prepareHumanElbowPath(
  end: number,
  events: readonly number[],
  arm: Required<Pick<IAutoMovieMotionHumanBend.ISolve, "body" | "side" | "fallback">>,
  request: (
    t: number,
  ) => Omit<IAutoMovieMotionHumanBend.ISolve, "body" | "side" | "fallback">,
): (t: number) => IAutoMovieVector3 {
  const solve: AutoMovieMotionHumanBend.PresetReader =
    AutoMovieMotionHumanBend.prepareSolve(arm);
  const { trajectory }: IPrepareHumanAdaptiveKnotsKnots =
    prepareHumanAdaptiveKnots({
      start: 0,
      end,
      requiredTimes: events,
      tolerance: { kind: "absolute", absolute: 0.002 },
      maxKnots: 64,
      evaluate: (t: number): readonly number[] => {
        const elbow: IAutoMovieVector3 = solve(request(t)).value;
        return [elbow.x, elbow.y, elbow.z];
      },
    });
  return (t: number): IAutoMovieVector3 => {
    const [x, y, z]: number[] = trajectory.position(t);
    return { x: x!, y: y!, z: z! };
  };
}
