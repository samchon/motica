import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { IAutoMovieStageLight } from "./IAutoMovieStageLight";

/** A rectangular emitting panel with extent-dependent falloff. */
export interface IAutoMovieStageLightArea extends IAutoMovieStageLight.IBase {
  /** Discriminator of an area panel. */
  type: "area";

  /** Finite nonzero world aim; local -Z is aligned with this vector. */
  direction: IAutoMovieVector3;

  /** Finite world centre in metres. */
  position: IAutoMovieVector3;

  /** Panel extent determines falloff without a separate cutoff. */
  range?: never;

  /** A rectangular panel has no spot cone. */
  coneAngle?: never;

  /**
   * Finite positive panel width along local X, in metres.
   *
   * @exclusiveMinimum 0
   */
  width: number;

  /**
   * Finite positive panel height along local Y, in metres.
   *
   * @exclusiveMinimum 0
   */
  height: number;

  /** Area lights render no shadow map. */
  castShadow?: never;

  /** Area lights render no shadow map. */
  shadow?: never;
}
