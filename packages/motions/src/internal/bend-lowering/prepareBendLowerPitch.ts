import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanBendLower,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieErrorRange,
  IAutoMovieVector3,
} from "@automovie/interface";

import { BEND_LOWER_REACH } from "../arm-placement/BEND_LOWER_REACH";
import { prepareOffset as humanHandPrepareOffset } from "../hand-placement/human-hand/prepareOffset";
import { prepareHumanTrunkResolve } from "../trunk-pose/prepareHumanTrunkResolve";
import type { BendLowerWristAt } from "./BendLowerWristAt";
import { DEEPEST } from "./DEEPEST";
import { SCAN } from "./SCAN";
import { prepareBendLowerLower } from "./prepareBendLowerLower";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * The least trunk pitch that brings the shoulder within reach of the target
 * under a strategy, over 0 to `DEEPEST` degrees of inclination: the first of
 * every `SCAN` degrees that reaches, refined by bisection from the one before.
 * Parameter body: The body.
 * Parameter posture: The standing posture.
 * Parameter target: The target.
 * Parameter side: The hand.
 * Parameter strategy: The strategy.
 * Parameter lean: The balance shift per unit sine of the inclination, metres.
 * Parameter reach: How near the shoulder must come to the target, metres;
 * `BEND_LOWER_REACH` of the arm plus the palm's offset when absent, a palm
 * laid on the target.
 * Returns: Degrees.
 * When even `DEEPEST` degrees leaves the target out of
 * reach, with the lowest height the hand reaches above the target's floor
 * point over the inclinations tried as the feasible range, or none when the
 * point lies beyond the arm's reach across the floor at all of them.
 */
export function prepareBendLowerPitch(
  body: IAutoMovieMotionHumanBody,
  side: AutoMovieHumanSide,
  strategy: IAutoMovieMotionHumanBendLower.ISolved["strategy"],
): (
  posture: IAutoMovieMotionHumanPosture,
  target: IAutoMovieVector3,
  lean: number,
  reach?: number,
  wristAt?: BendLowerWristAt,
  lateral?: number,
) => IAutoMovieResult<number, IAutoMovieMotionError, null> {
  const name: AutoMovieHumanoidBone = `${side}UpperArm`;
  const shoulderAt: ReturnType<typeof prepareHumanTrunkResolve> =
    prepareHumanTrunkResolve(body, [name]);
  const shoulderIndex: number = AutoMovieEngineBoneIndex[name];
  const lowerAt: ReturnType<typeof prepareBendLowerLower> =
    prepareBendLowerLower(body, strategy);
  // The palm's reach, read only for a caller that gives none.
  let palmed: number | undefined;
  function palmReach(): number {
    palmed ??= BEND_LOWER_REACH * (body.measure.upperArm + body.measure.forearm) +
      AutoMovieEngineVector3.length(humanHandPrepareOffset(body, side, "palm")().point);
    return palmed;
  }
  return (
    posture: IAutoMovieMotionHumanPosture,
    target: IAutoMovieVector3,
    lean: number,
    reach: number = palmReach(),
    wristAt?: BendLowerWristAt,
    lateral: number = 0,
  ): IAutoMovieResult<number, IAutoMovieMotionError, null> => {
    // The wrist gap and the lowest reachable height at this inclination.
    type Reading = { gap: number; floor: number };
    function read(deg: number): Reading {
      const lowered: IAutoMovieMotionHumanPosture = lowerAt(
        posture,
        deg,
        1,
        lean * Math.sin((deg * Math.PI) / 180),
        lateral,
      );
      const shoulder: IAutoMovieVector3 =
        shoulderAt(lowered)[shoulderIndex]!.worldPosition;
      const point: IAutoMovieVector3 =
        wristAt === undefined ? target : wristAt(lowered);
      const across: number = Math.hypot(
        point.x - shoulder.x,
        point.z - shoulder.z,
      );
      return {
        gap: AutoMovieEngineVector3.distance(point, shoulder) - reach,
        floor:
          across <= reach
            ? shoulder.y - Math.sqrt(reach * reach - across * across)
            : Infinity,
      };
    }
    const first: Reading = read(0);
    if (first.gap <= 0) return { success: true, value: 0 };
    let lowest: number = first.floor;
    let hi: number = SCAN;
    while (hi <= DEEPEST) {
      const scanned: Reading = read(hi);
      lowest = Math.min(lowest, scanned.floor);
      if (scanned.gap <= 0) break;
      hi += SCAN;
    }
    if (hi > DEEPEST) {
      const feasible: IAutoMovieErrorRange = {
        kind: "range",
        minimum: lowest,
        maximum: null,
        unit: "m",
      };
      return refuseHumanMotion({
        kind: "reach",
        axis: "target",
        value: target.y,
        ...(lowest === Infinity ? {} : { feasible }),
        reason:
          lowest === Infinity
            ? `A ${strategy} cannot bring the hand over a point ${target.y.toFixed(3)} m high there: it lies beyond the arm's reach across the floor at every inclination`
            : `A ${strategy} cannot bring the hand down to a point ${target.y.toFixed(3)} m high there; the lowest it reaches there is ${lowest.toFixed(3)} m`,
        fix: "step closer to the target, or choose a deeper strategy",
      }, undefined, target);
    }
    let lo: number = hi - SCAN;
    for (let i: number = 0; i < 30; i++) {
      const mid: number = (lo + hi) / 2;
      if (read(mid).gap > 0) lo = mid;
      else hi = mid;
    }
    return { success: true, value: hi };
  };
}
