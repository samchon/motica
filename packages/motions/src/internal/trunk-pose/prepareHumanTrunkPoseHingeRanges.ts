import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanTrunkPoseAxis } from "./IHumanTrunkPoseAxis";
import type { IHumanTrunkPoseWrist } from "./IHumanTrunkPoseWrist";
import type { IInterval } from "./IInterval";
import { OFFSET_RADIANS } from "./OFFSET_RADIANS";
import { feasibleOffset } from "./feasibleOffset";
import { intersect } from "./intersect";
import { nearestTurn } from "./nearestTurn";
import { prepareHumanTrunkPoseAxis } from "./prepareHumanTrunkPoseAxis";
import { prepareHumanTrunkPoseHingeRoom } from "./prepareHumanTrunkPoseHingeRoom";
import { prepareHumanTrunkPoseShoulder } from "./prepareHumanTrunkPoseShoulder";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * All shared hinge intervals, in degrees, with absent wrists leaving the
 * current intersection unchanged.
 */
export function prepareHumanTrunkPoseHingeRanges(
  body: IAutoMovieMotionHumanBody,
  arms: readonly (AutoMovieHumanSide | null)[],
  subject: string,
  field: (i: number) => string,
  extension: number = 0,
): (
  posture: IAutoMovieMotionHumanPosture,
) => (
  wrists: readonly (IHumanTrunkPoseWrist | undefined)[],
  filmTime?: number,
) => IAutoMovieResult<readonly IInterval[], IAutoMovieMotionError, null> {
  const axisOf: (posture: IAutoMovieMotionHumanPosture) => IHumanTrunkPoseAxis =
    prepareHumanTrunkPoseAxis(body);
  const roomOf: (posture: IAutoMovieMotionHumanPosture) => number =
    prepareHumanTrunkPoseHingeRoom(body);
  const shouldersOf: Readonly<Record<AutoMovieHumanSide, ReturnType<typeof prepareHumanTrunkPoseShoulder>>> = {
    left: prepareHumanTrunkPoseShoulder(body, "left"),
    right: prepareHumanTrunkPoseShoulder(body, "right"),
  };
  const length: number = body.measure.upperArm + body.measure.forearm;
  return (
    posture: IAutoMovieMotionHumanPosture,
  ): ReturnType<ReturnType<typeof prepareHumanTrunkPoseHingeRanges>> => {
    const hip: IHumanTrunkPoseAxis = axisOf(posture);
    const range: number = (Math.PI / 180) * roomOf(posture);
    return (wrists: readonly (IHumanTrunkPoseWrist | undefined)[], filmTime?: number): IAutoMovieResult<readonly IInterval[], IAutoMovieMotionError, null> => {
      let admitted: readonly IInterval[] = [
        [(-extension * Math.PI) / 180, range],
      ];
      const shoulders: Partial<Record<AutoMovieHumanSide, IAutoMovieVector3>> = {};
      for (const [i, w] of wrists.entries()) {
        if (w === undefined) continue;
        const arm: number = w.reach ?? length;
        const side: AutoMovieHumanSide = arms[i] ?? w.side;
        const s: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
          w.from ?? (shoulders[side] ??= shouldersOf[side](posture)),
          hip.point,
        );
        const along: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
          hip.axis,
          AutoMovieEngineVector3.dot(s, hip.axis),
        );
        const across: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
          s,
          along,
        );
        const d: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
          w.point,
          hip.point,
        );
        const a: number = AutoMovieEngineVector3.dot(d, across);
        const b: number = AutoMovieEngineVector3.dot(
          d,
          AutoMovieEngineVector3.cross(hip.axis, across),
        );
        const k: number =
          (AutoMovieEngineVector3.dot(s, s) +
            AutoMovieEngineVector3.dot(d, d) -
            arm * arm) /
            2 -
          AutoMovieEngineVector3.dot(d, along);
        const r: number = Math.hypot(a, b);

        // Every pitch reaches when even the farthest turn does.
        if (k <= -r) continue;
        const centre: number = Math.atan2(b, a);
        const shared: readonly IInterval[] =
          k > r ? [] : intersect(admitted, centre, Math.acos(k / r));
        if (shared.length === 0) {
          const closest: number = admitted.reduce(
            (most: number, bounds: IInterval): number => {
              const nearest: number = nearestTurn(bounds, centre);
              return Math.max(
                most,
                a * Math.cos(nearest) + b * Math.sin(nearest),
              );
            },
            -Infinity,
          );
          const gap: number = Math.sqrt(
            Math.max(
              0,
              AutoMovieEngineVector3.dot(s, s) +
                AutoMovieEngineVector3.dot(d, d) -
                2 * closest -
                2 * AutoMovieEngineVector3.dot(d, along),
            ),
          );
          // The goal moved along its approach by the largest offset any
          // hinge the other goals admit still reaches: negative when the
          // goal must come nearer.
          const offset: number = Math.max(...admitted.map(
            (bounds: IInterval): number =>
              feasibleOffset(hip, { along, across }, w, arm, bounds, OFFSET_RADIANS),
          ));
          return refuseHumanMotion({
            kind: "reach",
            axis: field(i),
            value: 0,
            feasible: {
              kind: "range",
              minimum: null,
              maximum: offset,
              unit: "m",
            },
            reason: `${subject}: no hinge at the hips within their range brings the ${w.from === undefined ? `${w.side} wrist within the arm` : "body surface onto the goal"}; it stays ${(gap - arm).toFixed(3)} m beyond the ${arm.toFixed(3)} m it may use, and the goal reaches only up to ${offset.toFixed(3)} m along its approach`,
            fix: "move the goal by the feasible offset along its approach, or step or kneel closer first",
          }, filmTime, w.point);
        }
        admitted = shared;
      }
      return {
        success: true,
        value: admitted.map(([low, high]: IInterval): IInterval =>
          [(low * 180) / Math.PI, (high * 180) / Math.PI],
        ),
      };
    };
  };
}
