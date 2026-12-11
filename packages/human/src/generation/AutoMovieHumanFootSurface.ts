import type {
  IAutoMovieHumanBodyCalibration,
} from "@automovie/interface";

import { humanFootSurfaceDerive } from "../internal/foot/foot-surface/humanFootSurfaceDerive";

/**
 * Source paths for the original rigid polygon foot, sampled from the same
 * published construction curves as the skin. No skin mesh is built. The foot's
 * material stations run from the heel toward the toes. Its path at the
 * existing Midfoot joint's longitudinal coordinate belongs to both rigid
 * modules; the forefoot continues on that same source chain. Rigid articulation
 * can open this seam, as in the original display. Named plantar samples
 * identify anatomy, not guaranteed floor contacts.
 */
export namespace AutoMovieHumanFootSurface {
  /**
   * Sample final calibrated curves once without retaining body/input state.
   * Every principal foot station survives, with a shared source path at
   * Midfoot and eight uniform phases plus named and footprint-extremum phases.
   * Source extrema use 64 phase brackets and 40 bounded golden-section steps;
   * the landmark definition is limited to these retained source paths. No
   * point is lowered to a floor, fitted to a target or inferred from girth.
   *
   * @evidence contracts/common.md#principled-implementation Reads the published heel-to-toe foot curve and skeleton; source stations and phases survive the one physical-unit conversion.
   * @evidence contracts/common.md#clear-and-simple-design Partitions one source chain at the existing Midfoot joint; bounded sampling belongs to FootPath.
   * @evidence contracts/common.md#prohibited-implementation-shortcuts No old forefoot assembly, projected point, synthetic floor contact or skin readback defines construction.
   * @evidence contracts/common.md#meaningful-documentation Distinguishes sampled support from a whole-foot clearance claim and states retained source identity.
   * @evidence contracts/performance.md#efficient-algorithms Uses bounded phase queries over source paths and emits small rings rather than a dense skin.
   * @evidence contracts/performance.md#reuse-equivalent-work One frozen bilateral descriptor is shared by the prepared skeleton's evaluations.
   * @evidence contracts/performance.md#bound-retention-and-release-resources Owns only frozen samples and addresses, without retaining the calibration or query closures.
   */
  export function derive(
    body: IAutoMovieHumanBodyCalibration,
    scale: number,
  ): ReturnType<typeof humanFootSurfaceDerive> {
    return humanFootSurfaceDerive(body, scale);
  }
}
