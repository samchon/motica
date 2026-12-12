import {
  AutoMovieEngineKinematics,
  AutoMovieEngineMath,
  AutoMovieEngineRomTolerance,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieHumanPreparedSkin,
  IAutoMovieJointPose,
  IAutoMovieResolvedBone,
} from "@automovie/interface";
import * as THREE from "three";

import { captureJointPose } from "./captureJointPose";
import { humanCaptureSkinIntersection } from "./humanCaptureSkinIntersection";
import type { prepareHumanCaptureLimit } from "./prepareHumanCaptureLimit";

/**
 * Seat both thighs with the medial knee surfaces at the sagittal plane.
 * Carry each measured skin offset on its femur, as in the contact offset
 * construction of ozz-animation's UpdateAnklesTarget. The skin survey then
 * reads the actual deformed surface independently.
 * https://github.com/guillaumeblanc/ozz-animation/blob/744eb9d99f606eda849acb0b1204f7a3dc20bca1/samples/foot_ik/sample_foot_ik.cc#L192-L235
 *
 * The rig's hip limits bracket each medial reach. Solve the signed distance
 * at the engine's angular resolution, including either endpoint. A range
 * that cannot reach the midline fails the engine's bracket check.
 */
export function humanCaptureSeatedKnees(
  prepared: IAutoMovieHumanPreparedSkin,
  limit: ReturnType<typeof prepareHumanCaptureLimit>,
  flexion: number,
): IAutoMovieJointPose[] {
  const resolve: ReturnType<typeof AutoMovieEngineKinematics.prepareResolvePose> =
    AutoMovieEngineKinematics.prepareResolvePose(
      prepared.skeleton,
      prepared.jointAxes,
      prepared.restFrames,
    );
  function read(
    bones: readonly IAutoMovieResolvedBone[],
    name: AutoMovieHumanoidBone,
  ): IAutoMovieResolvedBone {
    const bone: IAutoMovieResolvedBone | undefined = bones.find(
      (entry: IAutoMovieResolvedBone): boolean => entry.bone === name,
    );
    if (bone === undefined) throw new Error(`Cannot seat missing ${name}.`);
    return bone;
  }
  const centre: number = read(prepared.restBones, "hips").worldPosition.z;
  const joints: IAutoMovieJointPose[] = [];
  for (const side of ["left", "right"] as const) {
    const thigh: AutoMovieHumanoidBone = `${side}UpperLeg`;
    const shin: AutoMovieHumanoidBone = `${side}LowerLeg`;
    const sign: number = side === "right" ? 1 : -1;
    const hip: IAutoMovieResolvedBone = read(prepared.restBones, thigh);
    const knee: IAutoMovieResolvedBone = read(prepared.restBones, shin);
    const local: THREE.Vector3 = humanCaptureSkinIntersection(
      prepared,
      new THREE.Vector3().copy(knee.worldPosition),
      new THREE.Vector3(0, 0, -sign),
      "knee",
    ).sub(hip.worldPosition).applyQuaternion(
      new THREE.Quaternion().copy(hip.worldRotation).invert(),
    );
    function distance(abduction: number): number {
      const placed: IAutoMovieResolvedBone = read(resolve({
        skeleton: prepared.skeleton.id,
        root: null,
        joints: [captureJointPose(thigh, flexion, abduction, 0)],
      }), thigh);
      const lateral: number = placed.worldPosition.z +
        local.clone().applyQuaternion(placed.worldRotation).z;
      return sign * (lateral - centre);
    }
    const medial: number = limit(thigh, "abduction", "min");
    const lateral: number = limit(thigh, "abduction", "max");
    const angle: number = AutoMovieEngineMath.bracketedRoot(
      distance, medial, lateral, AutoMovieEngineRomTolerance,
    );
    joints.push(
      captureJointPose(thigh, flexion, angle, 0),
      captureJointPose(shin, flexion),
    );
  }
  return joints;
}
