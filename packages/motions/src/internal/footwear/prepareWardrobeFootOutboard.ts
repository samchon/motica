import {
  AutoMovieEngineMath,
  AutoMovieEnginePhysics,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import { HUMAN_ARM_TRAJECTORY_TOLERANCE } from "../body-kinematics/HUMAN_ARM_TRAJECTORY_TOLERANCE";
import { prepareHumanColliderPlacementPlace } from "../collider-placement/prepareHumanColliderPlacementPlace";

/** Read the upper-arm center's lateral clearance from the posed working leg. */
export function prepareWardrobeFootOutboard(
  body: IAutoMovieMotionHumanBody,
  side: AutoMovieHumanSide,
  shoulder: IAutoMovieVector3,
  outward: IAutoMovieVector3,
): (posture: IAutoMovieMotionHumanPosture, wrist: IAutoMovieVector3) => number {
  const thigh: AutoMovieHumanoidBone = `${side}UpperLeg`;
  const shank: AutoMovieHumanoidBone = `${side}LowerLeg`;
  const requested: readonly AutoMovieHumanoidBone[] = [thigh, shank];
  const resolve = prepareResolveHumanPosture(body, requested);
  const read = preparePoseBones(body, requested);
  const lateral = AutoMovieEngineRigidTransform.prepareRelative({
    position: shoulder,
    rotation: AutoMovieEngineMath.rotationBetween(
      { x: 1, y: 0, z: 0 },
      outward,
    ),
  });
  const segments = body.colliders.segments.filter(
    (segment) => segment.bone === thigh || segment.bone === shank,
  );
  const place = prepareHumanColliderPlacementPlace(segments, ({ shapes }) =>
    shapes.map(AutoMovieEnginePhysics.preparePhysicalShapeBounds),
  );
  const upperShare = body.measure.upperArm / (body.measure.upperArm + body.measure.forearm);
  return (posture, wrist): number => {
    let outside: number = 0;
    for (const { pose, prepared } of place(read(resolve(posture).pose))) {
      const frame: IAutoMovieRigidTransform = lateral(pose);
      for (const bounds of prepared)
        outside = Math.max(
          outside,
          bounds(frame).max.x + body.measure.upperArmRadius + HUMAN_ARM_TRAJECTORY_TOLERANCE / 1000,
        );
    }
    const wristOffset = AutoMovieEngineVector3.dot(
      AutoMovieEngineVector3.subtract(wrist, shoulder), outward,
    );
    // Set the shoulder far enough out for the inward shoulder–wrist chord at
    // the upper arm's share of the reach. The arm fit still checks true poses.
    return outside + Math.max(0, outside - wristOffset) * upperShare / (1 - upperShare);
  };
}
