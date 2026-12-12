import type {
  IAutoMovieHumanArmFrame,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanArmFrameCreate } from "../internal/arm/arm-frame/humanArmFrameCreate";

/**
 * Bone-relative material chart shared before arm or digit scalar constraints
 * are requested.
 */
export namespace AutoMovieHumanArmFrame {
  /**
   * Preserve the existing bone/share map and metre canonicalization without
   * preparing any section.
   */
  export function create(
    input: IAutoMovieHumanArmFrame.IInput,
  ): IAutoMovieResult<IAutoMovieHumanArmFrame.IOutput, IAutoMovieGeometryError, null> {
    return humanArmFrameCreate(input);
  }
}
