import type {
  IAutoMoviePhysicalJoint,
  IAutoMoviePhysicalProfile,
  IAutoMoviePhysicalSegment,
  IAutoMoviePhysicalSimulationError,
  IAutoMoviePlanPhysicalContactTargets,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { prepareRebasePhysicalTargets } from "../physical-joint-targets/prepareRebasePhysicalTargets";
import { prepareProjectPhysicalTargets } from "../physical-simulation/prepareProjectPhysicalTargets";
import { refusePhysicalSimulation } from "../physical-simulation/refusePhysicalSimulation";

/**
 * Project a body's authored joint limits and place the coherent tree at its
 * actual root.
 */
export function prepareInitialPhysicalContactTargets(
  profile: IAutoMoviePhysicalProfile,
  body: string,
): (
  moment: Pick<
    IAutoMoviePlanPhysicalContactTargets.IInput,
    "targets" | "actual"
  >,
) => IAutoMovieResult<Record<string, IAutoMovieRigidTransform>, IAutoMoviePhysicalSimulationError, null> {
    const root: string | undefined = profile.segments.find(
      (segment: IAutoMoviePhysicalSegment): boolean =>
        !profile.joints.some(
          (joint: IAutoMoviePhysicalJoint): boolean =>
            joint.child === segment.bone,
        ),
    )?.bone;
    if (root === undefined)
      return () => refusePhysicalSimulation({
        kind: "body", path: "$input.profile", value: profile.id,
        expected: "a rooted physical profile",
        reason: "The contact target profile has no root to place.",
        fix: "Declare a root segment and give each child a reachable parent.",
        location: { subject: body },
      });
    const project: ReturnType<typeof prepareProjectPhysicalTargets> =
      prepareProjectPhysicalTargets(profile);
    const rebase = prepareRebasePhysicalTargets(root);
    return ({ targets, actual }) => {
      const projected = project(targets);
      if (!projected.success) return { ...projected, value: null };
      const pose = actual[body]?.[root];
      if (pose === undefined)
        return refusePhysicalSimulation({
          kind: "target", path: "$input.actual", value: root,
          expected: "the displayed world pose of the target body's root",
          reason: `Contact fitting has no root pose for ${body}/${root}.`,
          fix: "Provide the target body and its root in the actual scene snapshot.",
          location: { subject: body },
        });
      return { success: true, value: rebase(projected.value.targets, pose) };
    };
}
