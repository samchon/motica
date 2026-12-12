import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { IAutoMovieLightShadow } from "../scene/IAutoMovieLightShadow";
import type { IAutoMovieStageLight } from "./IAutoMovieStageLight";

/** An aimed punctual source with a conical beam. */
export interface IAutoMovieStageLightSpot extends IAutoMovieStageLight.IBase {
  /** Discriminator of a spot source. */
  type: "spot";

  /** Finite nonzero world aim; local -Z is aligned with this vector. */
  direction: IAutoMovieVector3;

  /** Finite world origin in metres. */
  position: IAutoMovieVector3;

  /**
   * Finite nonnegative cutoff in metres; omitted or zero is unbounded.
   *
   * @minimum 0
   */
  range?: number;

  /**
   * Cone half-angle in degrees, within (0, 90]; omitted means 45.
   *
   * @exclusiveMinimum 0
   * @maximum 90
   */
  coneAngle?: number;

  /** A spot source has no panel width. */
  width?: never;

  /** A spot source has no panel height. */
  height?: never;

  /** Enabling shadows requires the shadow-map tuning record. */
  castShadow?: boolean;

  /** Allowed only with castShadow true. */
  shadow?: IAutoMovieLightShadow;
}
