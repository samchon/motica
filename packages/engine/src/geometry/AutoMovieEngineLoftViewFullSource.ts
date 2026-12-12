import type { IAutoMovieGeometryError, IAutoMovieLoftViewFullSource, IAutoMovieResult } from "@automovie/interface";

import * as implementation from "../internal/loft/engineLoftViewFullSource";

/**
 * Original native field values and physical2 before any loft or mesh.
 * Relief/shift composition is shared with chain consumers. This reader owns no
 * emitted rows, fitted source, legacy lift or geometry process.
 */
export namespace AutoMovieEngineLoftViewFullSource {
  /** Prepare the actual direct field and provide station-scoped point readers. */
  export function create(
    input: IAutoMovieLoftViewFullSource.IInput,
  ): IAutoMovieResult<IAutoMovieLoftViewFullSource.IReader, IAutoMovieGeometryError, null> {
    return implementation.create(input);
  }
}
