import type {
  IAutoMovieHumanGlutealConnection,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanGlutealConnectionCreate } from "../internal/trunk/gluteal-connection/humanGlutealConnectionCreate";

/** A gluteal root/contact derived from its actual composite original parent. */
export namespace AutoMovieHumanGlutealConnection {
  /**
   * Derive the internal root from full local AP chords, keeping the independent
   * apex/footprint.
   */
  export function create(
    input: IAutoMovieHumanGlutealConnection.IInput,
  ): IAutoMovieResult<IAutoMovieHumanGlutealConnection.IConnection, IAutoMovieGeometryError, null> {
    return humanGlutealConnectionCreate(input);
  }
}
