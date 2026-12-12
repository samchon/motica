import type {
  AutoMovieClinicalAxis,
  IAutoMovieHelperDriver,
  IAutoMovieJointPose,
} from "@automovie/interface";

/** A pose-space driver and the reader of its example weights. */
export interface IPreparedHelperDriver {
  /** The driver. */
  driver: IAutoMovieHelperDriver;

  /**
   * The weights of the driver's examples at its source's joint record,
   * absent at rest (`prepareHelperDriverWeights`).
   */
  weights: (
    joint: Pick<IAutoMovieJointPose, AutoMovieClinicalAxis> | undefined,
  ) => Float64Array;
}
