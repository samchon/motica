import type {
  IAutoMovieResult,
  IAutoMovieMotionCatenary,
  IAutoMovieVector3,
} from "@automovie/interface";

import { catenaryPrepare } from "../internal/motion-catenary/catenaryPrepare";
import { admitKernelResult } from "../internal/validation-shared/admitKernelResult";
import type { IAutoMovieEngineKernelError } from "./IAutoMovieEngineKernelError";

/** Shapes an inextensible line under world −Y gravity. */
export namespace AutoMovieEngineMotionCatenary {
  /** A hung line in world metres, independent of time. */
  export interface ICurve {
    /** The line's arc length, metres. */
    length: number;

    /** True when the line's length equals the distance between its ends. */
    taut: boolean;

    /** Vertex radius in metres. Infinity for taut and zero for doubled lines. */
    parameter: number;

    /** The lowest point between the two ends, including the ends. */
    lowest: IAutoMovieVector3;

    /** World point at arc distance in metres from the first end. Clamps at the ends. */
    point: (distance: number) => IAutoMovieVector3;

    /** Unit tangent toward the second end. At a doubled fold it points up. */
    tangent: (distance: number) => IAutoMovieVector3;
  }

  /** The input or numerical limit preventing an exact line. */
  export type RefusalKind = "length" | "span" | "precision";

  /**
   * Prepare a line between fixed endpoints.
   *
   * Give a positive finite length at least as long as the chord. Equality
   * gives a taut segment. Vertically aligned slack ends give a doubled line.
   * A nonrepresentable catenary returns a precision refusal.
   */
  export function prepare(
    props: IAutoMovieMotionCatenary.IProps,
  ): IAutoMovieResult<ICurve, IAutoMovieEngineKernelError<RefusalKind>, null> {
    return admitKernelResult(catenaryPrepare(props));
  }
}
