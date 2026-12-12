import type { IAutoMovieVector3 } from "@automovie/interface";

import { measureEquineGoniometryArchetype } from "../internal/equine-body-placement/measureEquineGoniometryArchetype";
import { AutoMovieArchetypeEquineJointLimits } from "./AutoMovieArchetypeEquineJointLimits";
import type { AutoMovieArchetypeQuadrupedBody } from "./AutoMovieArchetypeQuadrupedBody";

/**
 * Measure explicitly acquired equine landmark rays in an oriented clinical
 * plane.
 *
 * This operation measures the caller's markers; it cannot establish that they
 * are anatomically correct. The selected study's published landmarks and
 * included-angle side must be reproduced during acquisition. In particular,
 * coarse skeleton bar endpoints are not an automatic substitute for skin
 * markers or the 2016 goniometer rays. The measurement plane passes through the
 * middle marker, and its normal chooses the included-angle orientation.
 */
export namespace AutoMovieArchetypeEquineGoniometry {
  /** Caller-acquired points and plane, all in one right-handed Cartesian frame. */
  export interface IInput {
    /** Distal bone identifying its proximal joint. */
    readonly bone: AutoMovieArchetypeQuadrupedBody.Bone;

    /** Source whose landmark rays and included-angle side were acquired. */
    readonly studyDoi: AutoMovieArchetypeEquineJointLimits.IStudy["doi"];

    /**
     * First ray endpoint, joint vertex, second ray endpoint, in one length
     * unit.
     */
    readonly markers: readonly [
      Readonly<IAutoMovieVector3>,
      Readonly<IAutoMovieVector3>,
      Readonly<IAutoMovieVector3>,
    ];

    /** Nonzero oriented plane normal; magnitude is irrelevant and is normalized. */
    readonly planeNormal: Readonly<IAutoMovieVector3>;
  }

  /** Measured oriented angle and its source-specific observational diagnostic. */
  export interface IResult {
    /** Right-handed angle from first to second projected ray around normal. */
    readonly includedAngle: number;

    /** Independent unit normal used for measurement. */
    readonly normal: Readonly<IAutoMovieVector3>;

    /** Independent unit first and second rays after projection into the plane. */
    readonly projectedRays: readonly [
      Readonly<IAutoMovieVector3>,
      Readonly<IAutoMovieVector3>,
    ];

    /** Selected study diagnostic, or null when this joint has no retained data. */
    readonly comparison: AutoMovieArchetypeEquineJointLimits.IComparison | null;

    /**
     * The joint's included-angle bounds on its flexion side
     * (`AutoMovieArchetypeEquineJointLimits.ILimits`), or null when no
     * retained table measures it.
     */
    readonly limits: AutoMovieArchetypeEquineJointLimits.ILimits | null;
  }

  /**
   * Project marker rays and compare their oriented included angle.
   *
   * Translation, positive uniform scaling and normal magnitude do not change
   * the angle. Reversing the normal reverses its orientation. Projection
   * removes out-of-plane displacement; it does not correct perspective or
   * certify that the caller acquired the study's sagittal view. Exact computed
   * zero rays or projections, and nonrepresentable intermediate differences,
   * refuse.
   *
   * @param input Acquired landmarks, chosen plane, source and joint.
   * @returns Independent geometric measurement and source-specific comparison.
   * @throws {RangeError} For a zero normal/ray/projection or a source not
   *   measuring the selected known joint.
   */
  export function measure(input: IInput): IResult {
    return measureEquineGoniometryArchetype(input);
  }
}
