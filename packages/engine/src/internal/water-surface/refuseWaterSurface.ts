import type { AutoMovieEngineWaterSurface } from "../../fluid/AutoMovieEngineWaterSurface";
import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";

/** Build a water surface refusal; the feasible range defaults to none. */
export function refuseWaterSurface(
  type: AutoMovieEngineWaterSurface.RefusalKind,
  axis: string,
  value: number,
  fix: string,
  feasible: IKernelRefusal["feasible"] = null,
): IKernelRefusal<AutoMovieEngineWaterSurface.RefusalKind> {
  return { success: false, type, axis, value, feasible, fix };
}
