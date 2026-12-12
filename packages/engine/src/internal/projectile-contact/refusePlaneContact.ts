import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";
import type { AutoMovieEnginePhysicalProjectile } from "../../physics/AutoMovieEnginePhysicalProjectile";

export function refusePlaneContact(
  type: AutoMovieEnginePhysicalProjectile.PlaneContactRefusal,
  axis: string,
  value: number,
  fix: string,
): IKernelRefusal<AutoMovieEnginePhysicalProjectile.PlaneContactRefusal> {
  return { success: false, type, axis, value, feasible: null, fix };
}
