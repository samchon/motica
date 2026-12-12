import type {
  AutoMovieHumanoidBone,
  IAutoMovieGeometryError,
  IAutoMovieJointAxes,
  IAutoMovieRestFrame,
} from "@automovie/interface";

import type { IAutoMovieRenderModelInstance } from "./IAutoMovieRenderModelInstance";

/**
 * Immutable prepared render model sharing geometries and materials across any
 * number of independent posed instances (#3183).
 */
export interface IAutoMovieRenderPreparedModel {
  /** Model id of the source {@link IAutoMovieModel}. */
  readonly id: string;

  /** Whether the shared immutable assets of this prepared model have been disposed. */
  readonly disposed: boolean;

  /** Number of currently live, undisposed instances backed by this template. */
  readonly liveInstanceCount: number;

  /** Original preparation findings by part, shared with every instance. */
  readonly geometryFindings?: ReadonlyMap<string, readonly IAutoMovieGeometryError[]>;

  /**
   * Create an independent posed instance sharing immutable geometries and
   * materials with zero geometry rebuild.
   */
  instantiate(
    jointAxes?: Partial<Record<AutoMovieHumanoidBone, IAutoMovieJointAxes>>,
    restFrames?: Partial<Record<AutoMovieHumanoidBone, IAutoMovieRestFrame>>,
  ): IAutoMovieRenderModelInstance;

  /**
   * Retire all shared immutable geometries and materials once every instance
   * is finished (throws if any live instance still references them unless
   * `force` is true).
   */
  dispose(force?: boolean): void;
}
