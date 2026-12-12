import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { IAutoMovieLightShadow } from "../scene/IAutoMovieLightShadow";
import type { IAutoMovieStageLight } from "./IAutoMovieStageLight";

/** An omnidirectional source at one world position. */
export interface IAutoMovieStageLightPoint extends IAutoMovieStageLight.IBase {
  /** Discriminator of an omnidirectional source. */
  type: "point";

  /** Omnidirectional illumination has no aim vector. */
  direction?: never;

  /** Finite world origin in metres. */
  position: IAutoMovieVector3;

  /**
   * Finite nonnegative cutoff in metres; omitted or zero is unbounded.
   *
   * @minimum 0
   */
  range?: number;

  /** An omnidirectional source has no cone. */
  coneAngle?: never;

  /** A punctual source has no panel width. */
  width?: never;

  /** A punctual source has no panel height. */
  height?: never;

  /** Enabling shadows requires the shadow-map tuning record. */
  castShadow?: boolean;

  /** Allowed only with castShadow true. */
  shadow?: IAutoMovieLightShadow;
}
