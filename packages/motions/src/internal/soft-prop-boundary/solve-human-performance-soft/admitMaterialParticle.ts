import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/** Keep explicit grips off domain anchors and model cord ends. */
export function admitMaterialParticle(
  particle: number,
  count: number,
  first: number,
  reserved: ReadonlySet<number>,
): IAutoMovieResult<null, IAutoMovieMotionError> {
  if (
    !Number.isInteger(particle) ||
    particle < first ||
    particle >= count - first ||
    reserved.has(particle)
  )
    return refuseHumanMotion({
      kind: "parameter",
      axis: "particle",
      value: particle,
      reason: "the particle is outside the soft domain or reserved for an authored attachment",
      fix: "select a free material particle instead of a fixed anchor or cord endpoint",
    });
  return { success: true, value: null };
}
