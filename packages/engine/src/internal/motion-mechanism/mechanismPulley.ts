import type {
  IAutoMovieJointCouplingRatio,
  IAutoMovieResult,
} from "@automovie/interface";

import type { AutoMovieEngineMotionMechanism } from "../../motion/AutoMovieEngineMotionMechanism";
import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";
import { refuseKernel } from "../motion-validation/refuseKernel";

/**
 * Couples two sliding loads on one rope, so one rises as the other falls.
 */
export function mechanismPulley(
  props: AutoMovieEngineMotionMechanism.IPulley,
):
  | IAutoMovieResult.ISuccess<IAutoMovieJointCouplingRatio, never>
  | IKernelRefusal<AutoMovieEngineMotionMechanism.RefusalKind> {
  // Jolt's pulley holds L1 + r L2 constant, so the follower's segment
  // changes by -1/r of the leader's (JoltPhysics 7f019b7,
  // Jolt/Physics/Constraints/PulleyConstraint.h).
  if (props.ratio <= 0)
    return refuseKernel(
      "ratio",
      "ratio",
      props.ratio,
      "give a positive ratio of rope parts",
      { minimum: 0, unit: "" },
    );
  return {
    success: true,
    value: {
      type: "ratio",
      leader: props.leader,
      ratio: -1 / props.ratio,
      offset: props.offset ?? 0,
    },
  };
}
