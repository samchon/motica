import type { AutoMovieEngineMotionBallistic } from "../../motion/AutoMovieEngineMotionBallistic";
import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";

export function refuseAim(
  type: AutoMovieEngineMotionBallistic.AimRefusal,
  value: number,
  fix: string,
): IKernelRefusal<AutoMovieEngineMotionBallistic.AimRefusal> {
  return { success: false, type, axis: type, value, feasible: null, fix };
}
