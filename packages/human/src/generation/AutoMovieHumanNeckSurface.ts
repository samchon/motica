import type {
  IAutoMovieHumanBodyCalibration,
} from "@automovie/interface";

import { humanNeckSurfaceDerive } from "../internal/neck/neck-surface/humanNeckSurfaceDerive";

/**
 * A small display copy of the prepared body's actual neck and head exterior.
 *
 * The display band starts at the shoulder envelope's top mean height and uses
 * the public neck-length input as its requested height. This is an explicit
 * display convention, not a recovered menton or clinical neck landmark.
 * Continuous source centre-height selects its intermediate and upper paths; a
 * tilted path is not a horizontal surface cut. The skeleton's radii, joint
 * centres and clinical pose channels remain separate. Two further actual head
 * paths retain the existing one-third/two-thirds display heights toward the
 * source crown pole. No circle or horizontal radial direction replaces their
 * source shape. Both sides are sampled from the prepared full outline without
 * an independent reflection or fit.
 *
 * @evidence contracts/common.md#principled-implementation Actual source paths preserve the prepared exterior inside a requested-length display band; centre-height crossings assume no hidden reversal within a principal interval.
 * @evidence contracts/common.md#clear-and-simple-design One producer owns source addresses, measurements and the small display copy; the polygon consumer receives points rather than fitting another neck.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts The prepared body supplies every physical point; public targets, skeletal radii and head bevel dimensions do not resize them.
 * @evidence contracts/common.md#meaningful-documentation The namespace distinguishes source paths, display conventions, physical units and clinical measurements.
 * @evidence contracts/performance.md#efficient-algorithms Preparation measures the actual lower ring and resolves five crossings over principal intervals; six display rings and one pole are returned.
 * @evidence contracts/performance.md#reuse-equivalent-work The caller supplies its already calibrated body and prepares this copy once per fixed body; the producer performs no BodyLaw call.
 * @evidence contracts/performance.md#bound-retention-and-release-resources The producer retains no body or cache; its caller owns six rings, a pole and scalar metadata after temporary measurements are released.
 */
export namespace AutoMovieHumanNeckSurface {
  /**
   * Copy four neck paths, two head paths and the prepared source crown.
   *
   * Principal intervals only bracket the continuous centre-height root; their
   * spacing never selects the resulting station. Bisection resolves a bracket
   * to 1e-6 calibration mm in height or station. The neck centre path must
   * cross each neck target once within head/head.lower and each head target
   * once in the head chains, without an interior reversal that hides further
   * crossings inside one principal interval. Endpoint brackets do not prove
   * that premise for arbitrary source curves. Missing or multiple detected
   * crossings are refused rather than clamped or replaced by a skeletal radius.
   * Tangential contacts without a crossing are outside this display
   * convention.
   *
   * The actual lower ring supplies its mean world height. Public neck length
   * defines only the display band's requested height; it neither resizes the
   * source exterior nor identifies a menton. Half and three-quarter heights
   * retain the collar taper and upper tube within this four-layer display LOD.
   * These fractions are display sampling positions, not anatomical landmarks.
   * The head keeps its existing one-third/two-thirds heights between the copied
   * neck top and actual head.upper crown pole; the final height is that pole,
   * not a finite ring. Per-path material phases and projected-polygon zipper
   * coordinates are separate because source chain charts need not coincide.
   *
   * Path lookup scans L principal intervals and performs at most 64
   * evaluations per crossing; only six eight-point rings and their metadata
   * survive. Dense measurement rings are temporary. No parameter, body or cache
   * is retained. A missing or non-positive public length is unsupported here.
   *
   * @param body The same final body used to derive the skeleton.
   * @param scale Calibration millimetres to physical metres, including stature.
   * @param publicTargetCircumferenceMm Public physical mm, separate from source
   *   C.
   * @param publicLengthMm Public physical mm defining the display band height.
   * @evidence contracts/common.md#principled-implementation The actual shoulder-top mean height and public neck length define an explicit display band; continuous Loft.axis crossings select actual source paths, with the stated crossing limitations.
   * @evidence contracts/common.md#clear-and-simple-design The function coordinates existing loft evaluation and returns six small sections and a terminal point without another calibration, anatomical landmark detector or rig path.
   * @evidence contracts/common.md#prohibited-implementation-shortcuts No fixture address, circumference adjustment, head-bevel clamp or skeletal-radius fallback supplies geometry; requested-length display sampling is explicitly distinguished from anatomical recovery.
   * @evidence contracts/common.md#meaningful-documentation The comment states the display convention, numerical tolerance, crossing premise, units, costs and unsupported cases.
   * @evidence contracts/performance.md#efficient-algorithms Five linear interval scans and at most 64 bisections per detected crossing avoid a dense address grid; six 256-phase ring measurements supply source metrics and eight-point projections supply display coordinates.
   * @evidence contracts/performance.md#reuse-equivalent-work The body and scale are supplied by one fixed-body preparation; BodyLaw is not called and pose updates reuse the returned descriptor through the caller.
   * @evidence contracts/performance.md#bound-retention-and-release-resources Dense rings remain local; the returned six eight-point sections and one pole contain no body references or handles.
   */
  export function derive(
    body: IAutoMovieHumanBodyCalibration,
    scale: number,
    publicTargetCircumferenceMm: number | null,
    publicLengthMm: number | null,
  ): ReturnType<typeof humanNeckSurfaceDerive> {
    return humanNeckSurfaceDerive(
      body,
      scale,
      publicTargetCircumferenceMm,
      publicLengthMm,
    );
  }
}
