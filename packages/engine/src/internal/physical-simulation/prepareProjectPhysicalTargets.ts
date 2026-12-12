import type {
  IAutoMoviePhysicalJoint,
  IAutoMoviePhysicalProfile,
  IAutoMoviePhysicalSimulationError,
  IAutoMovieProjectPhysicalTargets,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { prepareProjectPhysicalJointRotation } from "../physical-joint-targets/prepareProjectPhysicalJointRotation";
import { inverse as inverseQuaternion } from "../rotation/quaternion/inverse";
import { multiply as multiplyQuaternion } from "../rotation/quaternion/multiply";
import { rotateVector as rotateVectorQuaternion } from "../rotation/quaternion/rotateVector";
import { add as addVector3 } from "../vectors/vector3/add";
import { length as lengthVector3 } from "../vectors/vector3/length";
import { subtract as subtractVector3 } from "../vectors/vector3/subtract";
import type { IProjectPhysicalTargetsPlacedJoint } from "./IProjectPhysicalTargetsPlacedJoint";
import { refusePhysicalSimulation } from "./refusePhysicalSimulation";

/**
 * Prepare the conversion of authored placements into the declared fixed-pivot
 * physical tree. It preserves root placement and requested parent-relative
 * rotations, projects every native angular coordinate, then reconstructs
 * coincident anchors in parent order. It reports the largest translation and
 * angular adjustment so an author can detect a physical approximation that
 * changes the intended pose. This operates on motor goals only, never on a
 * simulated or displayed frame.
 */
export function prepareProjectPhysicalTargets(
  profile: IAutoMoviePhysicalProfile,
): (
  authored: Readonly<Record<string, IAutoMovieRigidTransform>>,
) => IAutoMovieResult<IAutoMovieProjectPhysicalTargets.IResult, IAutoMoviePhysicalSimulationError, IAutoMovieProjectPhysicalTargets.IResult | null> {
  const children: string[] = profile.joints.map(
    (joint: IAutoMoviePhysicalJoint): string => joint.child,
  );
  const roots: string[] = profile.segments
    .map(({ bone }): string => bone)
    .filter((bone: string): boolean => !children.includes(bone));
  // The joints in the order their parents are placed: pass after pass over the
  // declared ones, a joint following its parent within the pass it is placed in.
  const placed: string[] = [...roots];
  const order: IProjectPhysicalTargetsPlacedJoint[] = [];
  let pending: IAutoMoviePhysicalJoint[] = [...profile.joints];
  for (let before: number = -1; before !== pending.length; ) {
    before = pending.length;
    const waiting: IAutoMoviePhysicalJoint[] = [];
    for (const joint of pending)
      if (placed.includes(joint.parent)) {
        placed.push(joint.child);
        order.push({
          joint,
          project: prepareProjectPhysicalJointRotation(joint),
          inverse: inverseQuaternion(joint.childFrame.rotation),
        });
      } else waiting.push(joint);
    pending = waiting;
  }
  return (
    authored: Readonly<Record<string, IAutoMovieRigidTransform>>,
  ): IAutoMovieResult<IAutoMovieProjectPhysicalTargets.IResult, IAutoMoviePhysicalSimulationError, IAutoMovieProjectPhysicalTargets.IResult | null> => {
    const targets: Record<string, IAutoMovieRigidTransform> = Object.create(
      null,
    );
    let maximumTranslation: number = 0;
    let maximumRotation: number = 0;
    for (const bone of roots) {
      const pose = authored[bone];
      if (pose === undefined) return missing(bone);
      targets[bone] = structuredClone(pose);
    }
    for (const { joint, inverse, project } of order) {
      const parent: IAutoMovieRigidTransform = targets[joint.parent]!;
      const originalParent: IAutoMovieRigidTransform = authored[joint.parent]!;
      const originalChild: IAutoMovieRigidTransform = authored[joint.child]!;
      if (!originalChild) return missing(joint.child);
      const original: IAutoMovieRigidTransform["rotation"] =
        multiplyQuaternion(
          inverseQuaternion(
            multiplyQuaternion(
              originalParent.rotation,
              joint.parentFrame.rotation,
            ),
          ),
          multiplyQuaternion(originalChild.rotation, joint.childFrame.rotation),
        );
      const relative: IAutoMovieRigidTransform["rotation"] =
        project(original);
      const rotation: IAutoMovieRigidTransform["rotation"] =
        multiplyQuaternion(
          multiplyQuaternion(
            multiplyQuaternion(parent.rotation, joint.parentFrame.rotation),
            relative,
          ),
          inverse,
        );
      const position: IAutoMovieRigidTransform["position"] =
        subtractVector3(
          addVector3(
            parent.position,
            rotateVectorQuaternion(parent.rotation, joint.parentFrame.position),
          ),
          rotateVectorQuaternion(rotation, joint.childFrame.position),
        );
      targets[joint.child] = { position, rotation };
      maximumTranslation = Math.max(
        maximumTranslation,
        lengthVector3(
          subtractVector3(position, originalChild.position),
        ),
      );
      const delta: IAutoMovieRigidTransform["rotation"] =
        multiplyQuaternion(inverseQuaternion(originalChild.rotation), rotation);
      maximumRotation = Math.max(
        maximumRotation,
        2 *
          Math.atan2(Math.hypot(delta.x, delta.y, delta.z), Math.abs(delta.w)),
      );
    }
    const value: IAutoMovieProjectPhysicalTargets.IResult = {
      targets, maximumTranslation, maximumRotation,
    };
    if (pending.length > 0)
      return {
        ...refusePhysicalSimulation({
          kind: "body",
          path: "$input.profile.joints",
          value: pending.map((joint) => joint.id),
          expected: "a declared parent reachable from a root for every joint",
          reason: "The physical target tree has unreachable joints.",
          fix: "Connect each joint's parent to the rooted physical profile.",
        }),
        value: Object.keys(targets).length > 0 ? value : null,
      };
    return { success: true, value };

    function missing(
      bone: string,
    ): IAutoMovieResult.IFailure<IAutoMovieProjectPhysicalTargets.IResult | null, IAutoMoviePhysicalSimulationError> {
      return {
        ...refusePhysicalSimulation({
          kind: "target",
          path: `$input.targets[${JSON.stringify(bone)}]`,
          value: bone,
          expected: "an authored world pose for the declared segment",
          reason: `No physical target was provided for ${bone}.`,
          fix: "Supply a coherent world pose for each segment of the profile.",
        }),
        value: Object.keys(targets).length > 0
          ? { targets, maximumTranslation, maximumRotation }
          : null,
      };
    }
  };
}
