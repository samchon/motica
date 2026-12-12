import type {
  AutoMovieHumanoidBone,
  IAutoMovieJointAxes,
  IAutoMovieJointConstraint,
  IAutoMovieJointRotationFrame,
  IAutoMovieSwingTwistBasis,
  IAutoMovieSwingTwistRegion,
} from "@automovie/interface";

import { DEFAULT_HUMANOID_ROM } from "../../humanoid-rom/DEFAULT_HUMANOID_ROM";
import { HUMANOID_REST_FRAMES } from "../../humanoid-rom/HUMANOID_REST_FRAMES";
import { BONE_NAMES } from "../../skeleton-bones/BONE_NAMES";
import { HUMANOID_JOINT_AXES } from "../joint-axes/HUMANOID_JOINT_AXES";
import { prepareMeasuredShoulderRegion } from "../swing-twist-region/prepareMeasuredShoulderRegion";
import { prepareSwingTwistRegion } from "../swing-twist-region/prepareSwingTwistRegion";
import type { IDefaultSwingTwistFrame } from "./IDefaultSwingTwistFrame";
import { swingTwistBasisOf } from "./swingTwistBasisOf";

export const HUMANOID_SWING_TWIST: readonly (
  | IDefaultSwingTwistFrame
  | undefined
)[] = BONE_NAMES.map(
  (
    bone: AutoMovieHumanoidBone,
  ): IDefaultSwingTwistFrame | undefined => {
    const axes: IAutoMovieJointAxes | undefined =
      HUMANOID_JOINT_AXES[bone];
    const constraint: IAutoMovieJointConstraint | undefined =
      DEFAULT_HUMANOID_ROM[bone];
    if (
      axes === undefined ||
      constraint === undefined ||
      constraint.swingTwist === undefined ||
      constraint.swingTwist === null
    )
      return undefined;
    const swing: IAutoMovieSwingTwistBasis.IBasis =
      swingTwistBasisOf(axes);
    const joint: IAutoMovieJointRotationFrame = {
      axes,
      frame: HUMANOID_REST_FRAMES[bone],
      swing,
    };
    let region: IAutoMovieSwingTwistRegion | undefined;
    const shoulder = bone === "leftUpperArm" ? "left" : bone === "rightUpperArm" ? "right" : undefined;
    return {
      axes,
      constraint,
      frame: joint.frame,
      get region(): IAutoMovieSwingTwistRegion {
        // Region preparation calls kinematics and math after module initialization.
        return (region ??= shoulder === undefined
          ? prepareSwingTwistRegion(constraint, joint)
          : prepareMeasuredShoulderRegion(constraint, joint, shoulder));
      },
      swing,
    };
  },
);
