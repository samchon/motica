import type {
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanClimbStairsFlight,
  IAutoMovieMotionHumanFrame,
  IAutoMovieMotionHumanPosture,
} from "@automovie/interface";

import {
  prepareHumanFootPoint,
} from "../dance-choreography/prepareHumanFootPoint";
import {
  prepareHumanFrameLocal,
} from "../reference-frames/prepareHumanFrameLocal";
import type { FlightBody } from "./prepare-climb-stairs-flight-flight/FlightBody";
import type { IFlightToe } from "./prepare-climb-stairs-flight-flight/IFlightToe";
import { footOf } from "./prepare-climb-stairs-flight-flight/footOf";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";

/*
 * The flight of stairs a climb is planned on: its shape as the author gives it,
 * the flight resolved in the performer's starting floor frame, and the surface
 * height under a point. Read by the climb's plan (`climbStairs`) and by the
 * capture that checks soles against the treads.
 */

/**
 * The flight a set of parameters describes for a performer standing as its
 * entry has it.
 * Parameter body: The body.
 * Returns: The flight of a standing posture, the parameters and the first
 * nosing's distance ahead of the toes when the parameters give none, metres
 * (`stairs.start`).
 * Use the tread count from timing. Report any riser or tread outside the range of the body.
 */
export function prepareClimbStairsFlightFlight(
  body: FlightBody,
): (
  posture: Pick<IAutoMovieMotionHumanPosture, "yaw" | "limbs">,
  params: IAutoMovieMotionHumanClimbStairsFlight.IStairs,
  start: number,
  count: number,
) => IAutoMovieResult<IAutoMovieMotionHumanClimbStairsFlight.IFlight, IAutoMovieMotionError, null> {
  const highest: number = 0.35 * body.measure.hipHeight;
  const shallowest: number = 0.6 * body.measure.footLength;
  const leftToe: IFlightToe = prepareHumanFootPoint(body, "left", "toe")();
  const rightToe: IFlightToe = prepareHumanFootPoint(body, "right", "toe")();
  return (
    posture: Pick<IAutoMovieMotionHumanPosture, "yaw" | "limbs">,
    params: IAutoMovieMotionHumanClimbStairsFlight.IStairs,
    start: number,
    count: number,
  ): IAutoMovieResult<IAutoMovieMotionHumanClimbStairsFlight.IFlight, IAutoMovieMotionError, null> => {
    const riser: number = params.riser ?? 0.17;
    const tread: number = params.tread ?? 0.28;
    const height: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(
      "riser", riser, { kind: "range", minimum: 0, maximum: highest, unit: "m", open: "minimum" },
    );
    const depth: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(
      "tread", tread, { kind: "range", minimum: shallowest, maximum: null, unit: "m" },
    );
    if (!height.success || !depth.success)
      return {
        success: false,
        value: null,
        errors: [...(height.success ? [] : height.errors), ...(depth.success ? [] : depth.errors)],
      };
    const yaw: number = posture.yaw;
    const left: IAutoMovieHumanLimbGoal = posture.limbs.leftLeg!;
    const right: IAutoMovieHumanLimbGoal = posture.limbs.rightLeg!;
    const frame: IAutoMovieMotionHumanFrame = {
      origin: {
        x: (left.point.x + right.point.x) / 2,
        y: 0,
        z: (left.point.z + right.point.z) / 2,
      },
      yaw,
    };
    const local: ReturnType<typeof prepareHumanFrameLocal> =
      prepareHumanFrameLocal(frame);
    const toe: number = Math.max(
      local(leftToe(footOf(left, yaw))).z,
      local(rightToe(footOf(right, yaw))).z,
    );
    const value: IAutoMovieMotionHumanClimbStairsFlight.IFlight = {
      frame,
      first: toe + (params.start ?? start),
      count,
      riser,
      tread,
      direction: params.direction ?? "up",
    };
    return { success: true, value };
  };
}
