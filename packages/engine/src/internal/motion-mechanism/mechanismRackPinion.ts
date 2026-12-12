import type {
  IAutoMovieJointCouplingRatio,
  IAutoMovieResult,
} from "@automovie/interface";

import type { AutoMovieEngineMotionMechanism } from "../../motion/AutoMovieEngineMotionMechanism";
import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";
import { refuseKernel } from "../motion-validation/refuseKernel";

/**
 * Couples a pinion, in degrees, and a rack, in metres.
 */
export function mechanismRackPinion(
  props: AutoMovieEngineMotionMechanism.IRackPinion,
):
  | IAutoMovieResult.ISuccess<IAutoMovieJointCouplingRatio, never>
  | IKernelRefusal<AutoMovieEngineMotionMechanism.RefusalKind> {
  // Jolt's rack and pinion holds θ = r d, with r = 2π / (the rack's travel
  // per pinion turn), which is one over the pitch radius: the rack moves
  // R θ, θ in radians (JoltPhysics 7f019b7,
  // Jolt/Physics/Constraints/RackAndPinionConstraint.h `SetRatio`,
  // ConstraintPart/RackAndPinionConstraintPart.h).
  if (props.radius <= 0)
    return refuseKernel(
      "radius",
      "radius",
      props.radius,
      "give a positive pitch radius",
      { minimum: 0, unit: "m" },
    );
  const metresPerDegree: number = (props.radius * Math.PI) / 180;
  return {
    success: true,
    value: {
      type: "ratio",
      leader: props.leader,
      ratio:
        props.from === "pinion" ? metresPerDegree : 1 / metresPerDegree,
      offset: props.offset ?? 0,
    },
  };
}
