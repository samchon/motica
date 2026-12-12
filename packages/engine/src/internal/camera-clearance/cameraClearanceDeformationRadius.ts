import {
  IAutoMovieModel,
  type IAutoMovieCameraClearanceDeformationRadius,
  type IAutoMovieConstraintError,
  type IAutoMovieResult,
} from "@automovie/interface";

import { overflowsBinary64 } from "../binary64/overflowsBinary64";
import { maximumRigReach } from "./maximumRigReach";
import { originRadius } from "./originRadius";

/**
 * A pose-independent radius about a model's origin that contains its supplied
 * portable part geometry in any pose of its rig, in model-space metres.
 * External bytes and renderer-only deformation are outside this bound.
 *
 * `extent` is the model's rest-pose box from {@link computeModelRestExtent}. A
 * rest point `p` bound at a joint whose root-to-joint chain length is `c`
 * lies at most `|p| + c` from that joint; after any joint rotations the joint
 * stays within `c` of the root, so the posed point stays within `|p| + 2c` of
 * the origin. Non-negative normalized skin weights blend such bounded
 * positions convexly, so the same radius holds skinned vertices as well as
 * parts rigidly attached to a bone. `c` is the longest chain that reaches a
 * bone some part rides or some skin influences; bone rest scale is ignored
 * because neither engine forward kinematics nor the viewer applies it. A
 * model with no skeleton answers the farthest rest corner alone.
 *
 * The caller must have validated the model with `validateModel`, which
 * guarantees closed parent links and skin joint names that exist. A chain or
 * radius that exceeds binary64 produces a finding on the affected model field.
 */
export function cameraClearanceDeformationRadius(
  model: IAutoMovieModel,
  extent: IAutoMovieCameraClearanceDeformationRadius.IExtent,
): IAutoMovieResult<number, IAutoMovieConstraintError, null> {
  const reach: ReturnType<typeof maximumRigReach> = maximumRigReach(model);
  if (!reach.success) return reach;
  const doubled: number = 2 * reach.value;
  const restRadius: number = originRadius(extent);
  const radius: number = restRadius + doubled;
  if (
    overflowsBinary64(doubled) ||
    overflowsBinary64(radius)
  )
    return { success: false, value: null, errors: [{
      domain: "constraint", kind: "range", severity: "error",
      path: overflowsBinary64(restRadius) ? "$input.parts" : "$input.skeleton",
      value: { restRadius, reach: reach.value, radius },
      expected: "A representable deformation radius in metres",
      reason: `camera clearance deformation radius for model "${model.id}" overflows`,
      fix: "Reduce the model's rest extent or the length of its rig chains.",
    }] };
  return { success: true, value: radius };
}
