import type { AutoMovieEngineMotionBallistic } from "../../motion/AutoMovieEngineMotionBallistic";
import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";

export function refuseFlight(
  type: AutoMovieEngineMotionBallistic.FlightLegRefusal,
  axis: string,
  value: number,
  fix: string,
): IKernelRefusal<AutoMovieEngineMotionBallistic.FlightLegRefusal> {
  return { success: false, type, axis, value, feasible: null, fix };
}
