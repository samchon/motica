import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanSeated,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanPostureHeading } from "../../body-kinematics/humanPostureHeading";
import { prepareHipJoints } from "../../rider-placement/equestrian/prepareHipJoints";
import { prepareRoot as seatedPrepareRoot } from "../../seated-placement/seated/prepareRoot";
import type { IReachLeg as ISitPlaceReachLeg } from "./IReachLeg";
import { band as sitPlaceBand } from "./band";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/*
 * Where and how a sit sits: the backs it settles into, the feet the seated legs
 * reach and the turn the performer stands at from the seat's heading, the last
 * two refused with the range that works.
 */

/**
 * Prepare a body's legs, which refuse feet they cannot reach from the seated
 * hips: each ankle must lie within the leg's reachable band from its hip joint
 * (`band`).
 * Parameter body: The body.
 * Returns: The check of the seat, the socket's point on the seat, the planted
 * ankles and the seated pitch, degrees.
 * When a foot is out of reach, with the reachable
 * distances ahead of the front edge.
 */
export function prepareReach(
  body: IAutoMovieMotionHumanBody,
): (
  seat: IAutoMovieMotionHumanSeated.ISeat,
  goal: IAutoMovieVector3,
  feet: Record<AutoMovieHumanSide, IAutoMovieVector3>,
  pitch: number,
) => IAutoMovieResult<Record<AutoMovieHumanSide, IAutoMovieVector3>, IAutoMovieMotionError, null> {
  const rootOf: ReturnType<typeof seatedPrepareRoot> =
    seatedPrepareRoot(body);
  const hipsOf: ReturnType<typeof prepareHipJoints> = prepareHipJoints(body);
  const legs: readonly ISitPlaceReachLeg[] = (["left", "right"] as const).map(
    (side: AutoMovieHumanSide): ISitPlaceReachLeg => ({
      side,
      band: sitPlaceBand(body, side),
    }),
  );
  return (
    seat: IAutoMovieMotionHumanSeated.ISeat,
    goal: IAutoMovieVector3,
    feet: Record<AutoMovieHumanSide, IAutoMovieVector3>,
    pitch: number,
  ): IAutoMovieResult<Record<AutoMovieHumanSide, IAutoMovieVector3>, IAutoMovieMotionError, null> => {
    const root: IAutoMovieVector3 = rootOf(goal, {
      yaw: seat.yaw,
      pitch,
      roll: 0,
    });

    const hips: Record<AutoMovieHumanSide, IAutoMovieVector3> = hipsOf(
      root,
      humanPostureHeading({ yaw: seat.yaw, pitch, roll: 0 }),
    );
    for (const {
    side,
    band: [shortest, longest],
  } of legs) {
      const hip: IAutoMovieVector3 = hips[side];
      const d: number = AutoMovieEngineVector3.length(
        AutoMovieEngineVector3.subtract(feet[side], hip),
      );
      if (d > longest || d < shortest) {
        const dy: number = hip.y - feet[side].y;
        const near: number = Math.sqrt(
          Math.max(0, shortest * shortest - dy * dy),
        );
        const far: number = Math.sqrt(Math.max(0, longest * longest - dy * dy));
        const edge: number = Math.hypot(hip.x - seat.at.x, hip.z - seat.at.z);
        return refuseHumanMotion({
        kind: "reach",
        axis: "seat",
        value: d,
        reason: `The ${side} ankle is ${d.toFixed(3)} m from its seated hip; stand with the ankles ${Math.max(0, near - edge).toFixed(3)} to ${(far - edge).toFixed(3)} m ahead of the seat's front edge`,
        fix: `stand with the ankles ${Math.max(0, near - edge).toFixed(3)} to ${(far - edge).toFixed(3)} m ahead of the seat's front edge`,
      }, undefined, feet[side]);
      }
    }
    return { success: true, value: feet };
  };
}
