import type { IAutoMovieTransform } from "@automovie/interface";

/** The body's phased progress and joint frames shared by all resting limbs. */
export interface IQuadrupedRestBodyStation {
  readonly body: number;
  readonly frames: readonly (IAutoMovieTransform | undefined)[];
}
