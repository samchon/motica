import {
  IAutoMovieCameraClearanceReport,
  IAutoMovieCameraDepthPrecisionReport,
  IAutoMovieVector3,
  type IAutoMovieCameraClearanceEvaluation,
  type IAutoMovieCompileCameraClearanceReports,
  type IAutoMovieEvaluateCameraDepthPrecision,
  type IAutoMovieSectionPlane,
} from "@automovie/interface";

import { compileCameraClearanceReports as compileCameraClearanceReportsImplementation } from "../internal/camera-clearance/compileCameraClearanceReports";
import { evaluateCameraClearanceOutcome } from "../internal/camera-clearance/evaluateCameraClearance";
import { evaluateCameraDepthPrecision } from "../internal/camera-clearance/evaluateCameraDepthPrecision";
import { sectionPlaneDistance } from "../internal/camera-clearance/sectionPlaneDistance";
import { sectionPlanesKeepPoint } from "../internal/camera-clearance/sectionPlanesKeepPoint";

/** Evaluate camera clearance, section planes and depth precision. */
export namespace AutoMovieEngineCameraClearance {
  /**
   * Compile clearance for each take with a declared camera envelope.
   *
   * Return `undefined` without sampling when no take needs clearance. Static
   * obstacles use rest boxes, and animated nodes use pose-independent radius
   * bounds scaled by their largest axis.
   *
   * Report stale geometry, unresolved cameras, clocks, models or bounds, morph
   * tracks and contacts to `out` . Any failure in this pass returns
   * `undefined` .
   */
  export function compileCameraClearanceReports(
    props: IAutoMovieCompileCameraClearanceReports.IProps,
  ): IAutoMovieCameraClearanceReport[] | undefined {
    return compileCameraClearanceReportsImplementation(props);
  }

  /**
   * Sweep a take's camera and parent-rig spheres against sampled obstacles.
   *
   * Touching and single-sample contact count. A stale revision returns before
   * sampling geometry. Order findings by interval, body before rig, then
   * obstacle ID.
   *
   * Use linear translation, constant scale, constant-speed rotation and
   * obstacles enclosed by endpoint boxes. The slerp sagitta does not cover the
   * sampler's small-angle normalized lerp.
   *
   * @param input - Complete current-revision camera and obstacle sample plan.
   * @returns The take's report: `clear` with no findings, `blocked` with each
   *   contact's part, obstacle and inclusive interval, or `stale`. An invalid
   *   clock, obstacle sample or derived bound returns a located finding.
   */
  export function evaluateCameraClearance(
    input: IAutoMovieCameraClearanceEvaluation,
  ): ReturnType<typeof evaluateCameraClearanceOutcome> {
    return evaluateCameraClearanceOutcome(input);
  }

  /**
   * Measure the widest perspective depth step in the required range.
   *
   * Use the cell ending at or containing the far required depth. An exact
   * range at the near plane has zero step. Invalid inputs and arithmetic,
   * out-of-clip ranges and insufficient precision have distinct statuses.
   * Equality passes.
   */
  export function evaluateAutoMovieCameraDepthPrecision(
    props: IAutoMovieEvaluateCameraDepthPrecision.IProps,
  ): IAutoMovieCameraDepthPrecisionReport {
    return evaluateCameraDepthPrecision(props);
  }

  /**
   * Signed distance in metres from a section plane to a world point, `n̂·(p −
   * p0)`.
   *
   * Positive is the removed side, negative is the kept side, and exactly zero
   * is the plane itself, which is kept. A cut taken at a floor's own level puts
   * every vertex of that floor at exactly zero, so dropping them would delete
   * the surface the reviewer asked to stand on. `three.js` discards a fragment
   * only at a negative distance to its own plane, which the viewer builds from
   * the negated normal, so this number and the drawn pixel agree at the
   * boundary.
   *
   * Throws a `RangeError` when the plane's normal is zero, because such a plane
   * names no half-space. A non-finite query point is not refused and yields
   * `NaN`.
   */
  export function autoMovieSectionPlaneDistance(
    plane: IAutoMovieSectionPlane,
    point: IAutoMovieVector3,
  ): number {
    return sectionPlaneDistance(plane, point);
  }

  /**
   * Whether every declared section plane keeps this world point.
   *
   * The planes intersect rather than union: a point survives only when no plane
   * removes it, and a point exactly on a plane is kept. That is what `three.js`
   * applies with `clipIntersection` false, which the viewer's
   * `applySectionPlanes` writes explicitly, so a point this reports as kept is
   * a point the renderer draws. A union would let a second plane restore what
   * the first cut away.
   *
   * An empty plane list keeps everything, which makes "no section" the absence
   * of a declaration rather than a separate mode. A degenerate plane throws the
   * `RangeError` of {@link sectionPlaneDistance} when it is reached; evaluation
   * stops at the first plane that removes the point.
   */
  export function autoMovieSectionPlanesKeepPoint(
    planes: readonly IAutoMovieSectionPlane[],
    point: IAutoMovieVector3,
  ): boolean {
    return sectionPlanesKeepPoint(planes, point);
  }
}
