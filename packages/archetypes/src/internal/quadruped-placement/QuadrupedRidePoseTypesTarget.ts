import type { IAutoMovieVector3 } from "@automovie/interface";

import type { IQuadrupedLimbOriented } from "../quadruped-anatomy/IQuadrupedLimbOriented";
import type { IQuadrupedRootRangeConstraint } from "../quadruped-anatomy/IQuadrupedRootRangeConstraint";
import type { QuadrupedScapulaBone } from "../quadruped-anatomy/QuadrupedScapulaBone";

/**
 * One sample's unchanged endpoint, relative fold and fixed neutral attachment.
 */
export interface QuadrupedRidePoseTypesTarget {
  /**
   * Chain and terminal-axis binding used for this sample.
   */
  solver: IQuadrupedLimbOriented;
  /**
   * Terminal endpoint, already including its sole clearance.
   */
  endpoint: IAutoMovieVector3;
  /**
   * Declared relative carpus/hock fold, degrees.
   */
  fold: number;
  /** A simple unloaded sagittal swing may shorten its fore-aft reach. */
  adjustSwing: boolean;
  /**
   * Proximal joint before the common body-root displacement.
   */
  attachment: IAutoMovieVector3;
  /**
   * A fore limb's shoulder blade.
   */
  blade?: QuadrupedScapulaBone;
  /**
   * The root constraint this target yields, read again once the root is chosen.
   */
  constraint: IQuadrupedRootRangeConstraint;
}
