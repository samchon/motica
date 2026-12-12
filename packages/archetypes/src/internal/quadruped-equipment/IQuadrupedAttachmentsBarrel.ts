import type { IAutoMovieVector3 } from "@automovie/interface";

import type { IQuadrupedBarrelSection } from "../quadruped-anatomy/IQuadrupedBarrelSection";

/**
 * A real barrel's axis endpoints and elliptic section, metres.
 */
export interface IQuadrupedAttachmentsBarrel {
  /**
   * First end's centre, model space.
   */
  from: IAutoMovieVector3;
  /**
   * Second end's centre, model space.
   */
  to: IAutoMovieVector3;
  /**
   * Positive semi-axes of the section.
   */
  section: IQuadrupedBarrelSection;
  /** Axial cap depth when it differs from the radial half-depth. */
  capDepth?: number;
}
