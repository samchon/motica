import type {
  IAutoMovieJointCouplingCrankSlider,
  IAutoMovieResult,
} from "@automovie/interface";

import type { AutoMovieEngineMotionMechanism } from "../../motion/AutoMovieEngineMotionMechanism";
import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";
import { refuseKernel } from "../motion-validation/refuseKernel";

/**
 * Couples a slider, in metres, to its crank, in degrees, as in an engine or a
 * pump.
 */
export function mechanismCrankSlider(
  props: AutoMovieEngineMotionMechanism.ICrankSlider,
):
  | IAutoMovieResult.ISuccess<IAutoMovieJointCouplingCrankSlider, never>
  | IKernelRefusal<AutoMovieEngineMotionMechanism.RefusalKind> {
  if (props.crank <= 0)
    return refuseKernel(
      "radius",
      "crank",
      props.crank,
      "give a positive throw",
      { minimum: 0, unit: "m" },
    );
  const least: number = props.crank + Math.abs(props.offset ?? 0);
  if (props.rod <= least)
    return refuseKernel(
      "rod",
      "rod",
      props.rod,
      "lengthen the rod past the crank and the offset together",
      { minimum: least, unit: "m" },
    );
  return {
    success: true,
    value: {
      type: "crankSlider",
      leader: props.leader,
      crank: props.crank,
      rod: props.rod,
      offset: props.offset ?? 0,
      dead: props.dead ?? 0,
    },
  };
}
