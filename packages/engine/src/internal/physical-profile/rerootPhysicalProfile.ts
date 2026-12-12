import type {
  IAutoMoviePhysicalJoint,
  IAutoMoviePhysicalJointAxis,
  IAutoMoviePhysicalProfile,
  IAutoMoviePhysicalSegment,
  IAutoMoviePhysicalSimulationError,
  IAutoMovieResult,
} from "@automovie/interface";

import { refusePhysicalSimulation } from "../physical-simulation/refusePhysicalSimulation";

export function rerootPhysicalProfile(
  profile: IAutoMoviePhysicalProfile,
  root: string,
): IAutoMovieResult<IAutoMoviePhysicalProfile, IAutoMoviePhysicalSimulationError, IAutoMoviePhysicalProfile | null> {
  /*
   * The same articulated tree held from another segment: every joint on the path
   * from the old root to the new one is inverted, so the new root is the fixed
   * base of a fixed-pivot solve and the old root moves through the inverted
   * joints.
   *
   * Inverting a joint swaps its parent and child with their frames and mirrors
   * each axis range to `[-maximum, -minimum]`. This is exact for the solvers'
   * coordinates: a relative rotation is `normalize(tan(a_x / 2), tan(a_y / 2),
   * tan(a_z / 2), 1)` and its inverse negates the three vector parts, so the
   * inverted joint's coordinates are the negated originals and every ROM limit is
   * kept.
   * @param profile An admitted fixed-pivot tree.
   * @param root The segment to hold.
   * @returns The rerooted profile, sharing every unchanged joint and segment.
   */
  function carrier(bone: string): IAutoMoviePhysicalJoint | undefined {
    return profile.joints.find(
      (joint: IAutoMoviePhysicalJoint): boolean => joint.child === bone,
    );
  }
  if (
    !profile.segments.some(
      (s: IAutoMoviePhysicalSegment): boolean => s.bone === root,
    )
  )
    return {
      ...refusePhysicalSimulation({
        kind: "relationship", path: "$input.root", value: root,
        expected: "a root segment declared on the physical profile",
        reason: `Unknown physical reroot segment ${root}.`,
        fix: "Select a segment from the supplied profile.",
      }),
      value: profile,
    };
  const inverted: IAutoMoviePhysicalJoint[] = [];
  for (let joint = carrier(root); joint; joint = carrier(joint.parent)) {
    if (inverted.includes(joint))
      return refusePhysicalSimulation({
        kind: "body", path: "$input.profile.joints", value: joint.id,
        expected: "an acyclic chain from the selected physical root",
        reason: "Rerooting encountered a cycle in the profile's joints.",
        fix: "Remove the cycle and keep one rooted parent chain per segment.",
      });
    inverted.push(joint);
  }
  const joints: IAutoMoviePhysicalJoint[] = profile.joints.map(
    (joint: IAutoMoviePhysicalJoint): IAutoMoviePhysicalJoint =>
      inverted.includes(joint)
        ? {
            ...joint,
            parent: joint.child,
            child: joint.parent,
            parentFrame: joint.childFrame,
            childFrame: joint.parentFrame,
            axes: joint.axes.map(
              (
                axis: IAutoMoviePhysicalJointAxis,
              ): IAutoMoviePhysicalJointAxis => ({
                ...axis,
                minimum: -axis.maximum,
                maximum: -axis.minimum,
              }),
            ),
          }
        : joint,
  );
  return { success: true, value: { ...profile, joints } };
}
