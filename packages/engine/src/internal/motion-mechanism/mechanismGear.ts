import type {
  IAutoMovieJointCouplingRatio,
  IAutoMovieResult,
} from "@automovie/interface";

import type { AutoMovieEngineMotionMechanism } from "../../motion/AutoMovieEngineMotionMechanism";
import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";
import { refuseKernel } from "../motion-validation/refuseKernel";

/**
 * Couples two meshing gears by their teeth.
 */
export function mechanismGear(
  props: AutoMovieEngineMotionMechanism.IGear,
):
  | IAutoMovieResult.ISuccess<IAutoMovieJointCouplingRatio, never>
  | IKernelRefusal<AutoMovieEngineMotionMechanism.RefusalKind> {
  // Jolt's gear holds w1·a + r w2·b = 0 with r = driven / driver teeth, so
  // the driven turns -driver/driven of the driver; an internal ring's axis
  // turns the same way (JoltPhysics 7f019b7,
  // Jolt/Physics/Constraints/GearConstraint.h `SetRatio`,
  // ConstraintPart/GearConstraintPart.h).
  if (props.driver < 1)
    return refuseKernel(
      "teeth",
      "driver",
      props.driver,
      "give at least one tooth",
      { minimum: 1, unit: "teeth" },
    );
  if (props.driven < 1)
    return refuseKernel(
      "teeth",
      "driven",
      props.driven,
      "give at least one tooth",
      { minimum: 1, unit: "teeth" },
    );
  return {
    success: true,
    value: {
      type: "ratio",
      leader: props.leader,
      ratio:
        ((props.internal === true ? 1 : -1) * props.driver) / props.driven,
      offset: props.offset ?? 0,
    },
  };
}
