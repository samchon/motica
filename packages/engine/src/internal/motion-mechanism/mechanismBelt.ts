import type {
  IAutoMovieJointCouplingRatio,
  IAutoMovieResult,
} from "@automovie/interface";

import type { AutoMovieEngineMotionMechanism } from "../../motion/AutoMovieEngineMotionMechanism";
import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";
import { refuseKernel } from "../motion-validation/refuseKernel";

/**
 * Couples two wheels on one belt or chain, both in degrees.
 */
export function mechanismBelt(
  props: AutoMovieEngineMotionMechanism.IBelt,
):
  | IAutoMovieResult.ISuccess<IAutoMovieJointCouplingRatio, never>
  | IKernelRefusal<AutoMovieEngineMotionMechanism.RefusalKind> {
  // A belt moves both rims at one speed, ω1 r1 = ω2 r2: the gear relation
  // of JoltPhysics 7f019b7, Jolt/Physics/Constraints/GearConstraint.h, with
  // radii for teeth. An open belt turns both wheels the same way, a crossed
  // one opposite ways.
  if (props.driver <= 0)
    return refuseKernel(
      "radius",
      "driver",
      props.driver,
      "give a positive radius",
      { minimum: 0, unit: "m" },
    );
  if (props.driven <= 0)
    return refuseKernel(
      "radius",
      "driven",
      props.driven,
      "give a positive radius",
      { minimum: 0, unit: "m" },
    );
  return {
    success: true,
    value: {
      type: "ratio",
      leader: props.leader,
      ratio:
        ((props.crossed === true ? -1 : 1) * props.driver) / props.driven,
    },
  };
}
