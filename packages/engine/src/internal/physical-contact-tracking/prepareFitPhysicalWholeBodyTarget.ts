import type {
  IAutoMovieFitPhysicalWholeBodyTarget,
  IAutoMoviePhysicalJoint,
  IAutoMoviePhysicalProfile,
  IAutoMoviePhysicalSegment,
  IAutoMoviePhysicalSimulationError,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieSolvePhysicalArticulationTargets,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareSolvePhysicalArticulationTargets } from "../physical-joint-targets/prepareSolvePhysicalArticulationTargets";
import { rerootPhysicalProfile } from "../physical-profile/rerootPhysicalProfile";
import { refusePhysicalSimulation } from "../physical-simulation/refusePhysicalSimulation";
import {
  inverse as inverseQuaternion,
  multiply,
  rotateVector,
} from "../rotation/quaternion";
import { mapAvailableResult } from "../validation-shared/mapAvailableResult";
import { add, scale, subtract } from "../vectors/vector3";
import type { IFitPhysicalWholeBodyTargetFixed } from "./IFitPhysicalWholeBodyTargetFixed";
import type { IFitPhysicalWholeBodyTargetMoment } from "./IFitPhysicalWholeBodyTargetMoment";
import { alongFitPhysicalWholeBodyTarget } from "./alongFitPhysicalWholeBodyTarget";

/**
 * Fit a whole articulated body to one endpoint goal while a support segment
 * stays held, turning only about its contact.
 *
 * The tree is held from the support (rerootPhysicalProfile), and a
 * virtual base hinges onto it at the contact point about the contact normal
 * within the declared turn, so the old root (a pelvis) rotates, tilts and
 * translates through the support chain's own joints while the reaching chain
 * reaches. Every coordinate stays inside its own declared ROM, the contact
 * point never moves, and the bounded articulation solver
 * (solvePhysicalArticulationTargets) accepts only residual decreases.
 * The residual is the goal point's world error in metres and, when an approach
 * is declared, the weighted difference between the endpoint's local direction
 * carried to world and the approach direction.
 * @returns World poses of every original segment, and the residual report, at a
 * moment's goal, targets and support contact.
 */
export function prepareFitPhysicalWholeBodyTarget(
  input: IFitPhysicalWholeBodyTargetFixed,
): (
  moment: IFitPhysicalWholeBodyTargetMoment,
) => IAutoMovieResult<IAutoMovieFitPhysicalWholeBodyTarget.IResult, IAutoMoviePhysicalSimulationError, IAutoMovieFitPhysicalWholeBodyTarget.IResult | null> {
  const pivot: string = `${input.support.bone}:pivot`;
  if (
    input.profile.segments.some(
      (s: IAutoMoviePhysicalSegment): boolean => s.bone === pivot,
    )
  )
    return () => invalid(pivot, "a free generated support pivot name");
  const rooted = rerootPhysicalProfile(
    input.profile,
    input.support.bone,
  );
  if (!rooted.success) return () => ({ ...rooted, value: null });
  const rerooted: IAutoMoviePhysicalProfile = rooted.value;
  const inverted: string[] = rerooted.joints
    .filter(
      (joint: IAutoMoviePhysicalJoint, k: number): boolean =>
        joint !== input.profile.joints[k],
    )
    .map((joint: IAutoMoviePhysicalJoint): string => joint.id);

  // A listed segment moves by its joint toward the old root, which after
  // inversion is the joint whose child is its old parent.
  const listed: string[] = [
    input.support.bone,
    ...input.profile.joints
      .filter((joint: IAutoMoviePhysicalJoint): boolean =>
        input.bones.includes(joint.child),
      )
      .map((joint: IAutoMoviePhysicalJoint): string =>
        inverted.includes(joint.id) ? joint.parent : joint.child,
      ),
  ];
  const moving: string[] = listed.filter(
    (bone, at) => listed.indexOf(bone) === at,
  );
  const axes: IAutoMoviePhysicalJoint["axes"] = [
    {
      axis: "x",
      minimum: input.support.minimum,
      maximum: input.support.maximum,
      stiffness: 0,
      damping: 0,
      maximumTorque: 0,
      channel: `${pivot}.turn`,
    },
  ];
  return ({ targets: authored, goal, support }: IFitPhysicalWholeBodyTargetMoment) => {
    const held: IAutoMovieRigidTransform | undefined = authored[input.support.bone];
    if (held === undefined || authored[goal.bone] === undefined)
      return invalid(held === undefined ? input.support.bone : goal.bone,
        "authored world poses for the support and goal segments");
    const frame: IAutoMovieRigidTransform["rotation"] = alongFitPhysicalWholeBodyTarget(
      support.normal,
    );
    const inverse: IAutoMovieRigidTransform["rotation"] =
      inverseQuaternion(held.rotation);

    // A virtual base hinged onto the support at its contact, about its normal.
    const profile: IAutoMoviePhysicalProfile = {
      ...rerooted,
      segments: [
        ...rerooted.segments,
        {
          bone: pivot,
          neutral: { position: { ...support.point }, rotation: frame },
          mass: 0,
          centerOfMass: { x: 0, y: 0, z: 0 },
          inertia: { x: 0, y: 0, z: 0 },
          inertiaRotation: { x: 0, y: 0, z: 0, w: 1 },
          shapes: [],
        },
      ],
      joints: [
        ...rerooted.joints,
        {
          id: pivot,
          parent: pivot,
          child: input.support.bone,
          parentFrame: {
            position: { x: 0, y: 0, z: 0 },
            rotation: { x: 0, y: 0, z: 0, w: 1 },
          },
          childFrame: {
            position: rotateVector(
              inverse,
              subtract(support.point, held.position),
            ),
            rotation: multiply(inverse, frame),
          },
          axes,
        },
      ],
    };

    function measure(
      poses: Readonly<Record<string, IAutoMovieRigidTransform>>,
    ): number[] {
      const pose: IAutoMovieRigidTransform = poses[goal.bone]!;
      const error: IAutoMovieVector3 = subtract(
        add(pose.position, rotateVector(pose.rotation, goal.localPoint)),
        goal.point,
      );
      const approach: typeof goal.approach = goal.approach;
      const turned: IAutoMovieVector3 = approach
        ? scale(
            subtract(
              rotateVector(pose.rotation, approach.localDirection),
              approach.direction,
            ),
            approach.weight,
          )
        : { x: 0, y: 0, z: 0 };
      return [error.x, error.y, error.z, turned.x, turned.y, turned.z];
    }
    const solved =
      prepareSolvePhysicalArticulationTargets({ profile, bones: moving })({
        targets: {
          ...authored,
          [pivot]: { position: { ...support.point }, rotation: frame },
        },
        measure,
        iterations: input.iterations,
        tolerance: input.tolerance,
      });
    return mapAvailableResult(
      solved,
      (solvedValue: IAutoMovieSolvePhysicalArticulationTargets.IResult): IAutoMovieFitPhysicalWholeBodyTarget.IResult => {
        const rows: number[] = measure(solvedValue.targets);
        const { [pivot]: _pivot, ...targets } = solvedValue.targets;
        return {
          targets,
          residual: solvedValue.residual,
          position: Math.hypot(rows[0]!, rows[1]!, rows[2]!),
          approach: Math.hypot(rows[3]!, rows[4]!, rows[5]!),
        };
      },
    );
  };

  function invalid(value: string, expected: string): ReturnType<typeof refusePhysicalSimulation> {
    return refusePhysicalSimulation({
      kind: "relationship", path: "$input.support", value, expected,
      reason: "The whole-body target cannot be held at its declared support.",
      fix: "Name the support and goal segments and provide their placements.",
    });
  }
}
