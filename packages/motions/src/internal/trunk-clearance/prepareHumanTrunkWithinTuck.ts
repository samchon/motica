import { AutoMovieEngineBoneIndex, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanLimits,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanPoseBones } from "../body-kinematics/IHumanPoseBones";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { addWeightedTrunkSpineAngles } from "../trunk-authoring/addWeightedTrunkSpineAngles";
import type { IHumanTrunkPoseAxis } from "../trunk-pose/IHumanTrunkPoseAxis";
import { prepareAuthoredHumanTrunkPose } from "../trunk-pose/prepareAuthoredHumanTrunkPose";
import { prepareHumanTrunkPoseAxis } from "../trunk-pose/prepareHumanTrunkPoseAxis";

/**
 * Flex the neck, then the head, by the least angles that bring a head point's
 * circle about the hips' hinge axis within the goal's tolerance of a goal
 * nearer that axis than the point: a headbutt's partner face, which the hinge
 * alone carries the forehead past, since it only turns the point about the
 * axis at its own distance. A headbutt drives the forehead with the neck
 * flexed and the chin tucked as well as with the trunk.
 *
 * The hinge stops the point anywhere within the tolerance `r` of the goal, so
 * the circle needs to pass the goal no nearer than `r`: with `a` the goal's
 * offset from the point along the axis, the point's distance from the axis
 * may exceed the goal's by `√(r² − a²)`. A goal the circle already passes
 * that near, such as a peek's at the point's own distance, keeps the posture.
 *
 * In the plane square to the hip axis, with `L1` a joint's distance from the
 * axis, `L2` the head point's from that joint and `D` the distance the point
 * must close to, the joint's angle between the axis and the point closes from
 * its present `γ0` to `γ* = acos((L1² + L2² − D²) / (2 L1 L2))`. The neck
 * takes what its flexion range leaves of `γ0 − γ*` first, and the head the
 * rest within its own range.
 *
 * @param body The performer's body.
 * @param limits The performer's joint limits.
 * @returns The tucked posture, given a posture, the head point it carries, the
 *   goal, in world metres, and the goal's tolerance, metres.
 */
export function prepareHumanTrunkWithinTuck(
  body: IAutoMovieMotionHumanBody,
  limits: IAutoMovieMotionHumanLimits["joints"],
): (
  posture: IAutoMovieMotionHumanPosture,
  point: (posture: IAutoMovieMotionHumanPosture) => IAutoMovieVector3,
  goal: IAutoMovieVector3,
  tolerance: number,
) => IAutoMovieMotionHumanPosture {
  const axisOf: (posture: IAutoMovieMotionHumanPosture) => IHumanTrunkPoseAxis =
    prepareHumanTrunkPoseAxis(body);
  const bones: IHumanPoseBones = preparePoseBones(body, ["neck", "head"]);
  const authored: ReturnType<typeof prepareAuthoredHumanTrunkPose> =
    prepareAuthoredHumanTrunkPose(body);
  return (
    posture: IAutoMovieMotionHumanPosture,
    point: (posture: IAutoMovieMotionHumanPosture) => IAutoMovieVector3,
    goal: IAutoMovieVector3,
    tolerance: number,
  ): IAutoMovieMotionHumanPosture => {
    const hip: IHumanTrunkPoseAxis = axisOf(posture);
    const across = (offset: IAutoMovieVector3): number =>
      AutoMovieEngineVector3.length(
        AutoMovieEngineVector3.subtract(
          offset,
          AutoMovieEngineVector3.scale(
            hip.axis,
            AutoMovieEngineVector3.dot(offset, hip.axis),
          ),
        ),
      );
    const radius = (p: IAutoMovieVector3): number =>
      across(AutoMovieEngineVector3.subtract(p, hip.point));
    let tucked: IAutoMovieMotionHumanPosture = posture;
    for (const joint of JOINTS) {
      const from: IAutoMovieVector3 = point(tucked);
      const far: number = radius(from);
      // A flexion in the plane square to the axis keeps the point's place
      // along it, so the goal's axial offset spends the tolerance first.
      const along: number = AutoMovieEngineVector3.dot(
        AutoMovieEngineVector3.subtract(goal, from),
        hip.axis,
      );
      const reach: number =
        radius(goal) + Math.sqrt(Math.max(0, tolerance * tolerance - along * along));
      if (far - reach <= 8 * Number.EPSILON * Math.max(far, reach)) break;
      const resolved: IAutoMovieResolvedBones = bones(
        authored(tucked, tucked.joints),
      );
      const pivot: IAutoMovieVector3 =
        resolved[AutoMovieEngineBoneIndex[joint]]!.worldPosition;
      const near: number = radius(pivot);
      const arm: number = across(AutoMovieEngineVector3.subtract(from, pivot));
      const opening = (distance: number): number =>
        Math.acos(
          Math.min(
            1,
            Math.max(
              -1,
              (near * near + arm * arm - distance * distance) / (2 * near * arm),
            ),
          ),
        );
      const flexion: number = tucked.joints[joint]?.[0] ?? 0;
      const room: number = (limits[joint]?.flexion.maximum ?? flexion) - flexion;
      const turn: number = Math.min(
        room,
        ((opening(far) - opening(reach)) * 180) / Math.PI,
      );
      if (turn <= 0) continue;
      tucked = {
        ...tucked,
        joints: {
          ...tucked.joints,
          [joint]: addWeightedTrunkSpineAngles(
            tucked.joints[joint],
            [turn, 0, 0],
            1,
          ),
        },
      };
    }
    return tucked;
  };
}

const JOINTS = ["neck", "head"] as const;
