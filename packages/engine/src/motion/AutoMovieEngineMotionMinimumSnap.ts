import type {
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { minimumSnapPrepare } from "../internal/motion-minimum-snap/minimumSnapPrepare";
import { admitKernelResult } from "../internal/validation-shared/admitKernelResult";
import type { IAutoMovieEngineKernelError } from "./IAutoMovieEngineKernelError";

/**
 * A trajectory that minimizes integrated squared snap at fixed key times.
 *
 * Position, velocity, acceleration and jerk are continuous across keys.
 * The trajectory may overshoot between keys. Use
 * `AutoMovieEngineMotionKeyCurve` when a channel must stay monotone.
 */
export namespace AutoMovieEngineMotionMinimumSnap {
  /** A point the curve passes. */
  export interface IKey {
    /** Finite film seconds, strictly increasing. */
    time: number;

    /** The point, world metres. */
    position: IAutoMovieVector3;

    /** World metres per second. When absent, zero at the ends and free inside. */
    velocity?: IAutoMovieVector3;

    /** World metres per second squared. Free at any key when absent. */
    acceleration?: IAutoMovieVector3;
  }

  /** The curve at a second. */
  export interface IState {
    /** The point, world metres. */
    position: IAutoMovieVector3;

    /** Metres per second. */
    velocity: IAutoMovieVector3;

    /** Metres per second squared. */
    acceleration: IAutoMovieVector3;

    /** Metres per second cubed. */
    jerk: IAutoMovieVector3;

    /** Metres per second to the fourth. */
    snap: IAutoMovieVector3;
  }

  /** A prepared curve. */
  export interface IPrepared {
    /** The first key's film second. */
    start: number;

    /** The last key's film second. */
    end: number;

    /** Read at film second `t`, clamped to the end states including rates. */
    at: (t: number) => IState;
  }

  /** Why a curve is refused. */
  export type RefusalKind = "keys" | "seconds" | "precision";

  /**
   * Prepare the least-snap trajectory through the authored key states.
   *
   * Jerk is free at every key. Each interior key shares its derivatives
   * between the two adjacent segments. An exact interior key reads the
   * following segment's snap.
   *
   * Uses the fixed/free derivative formulation of Richter, Bry and Roy
   * (ISRR 2013, section 3.3, equations 10–13). Preparation factors one dense system
   * shared by the three axes. For `n` keys it costs `O(n³)` time and `O(n²)`
   * workspace. Reads keep `O(n)` prepared data and take `O(log n)` time.
   *
   * @param keys At least two keys on the film clock, in increasing order.
   * @returns The trajectory or a refusal. `keys` asks for at least two keys.
   *   `seconds` identifies the first key that needs to move later. `precision`
   *   identifies a span outside the usable arithmetic range or a fit that
   *   exceeds binary64 arithmetic or the shared solver's pivot bound.
   * @see https://groups.csail.mit.edu/rrg/papers/Richter_ISRR13.pdf
   */
  export function prepare(
    keys: readonly IKey[],
  ): IAutoMovieResult<IPrepared, IAutoMovieEngineKernelError<RefusalKind>, null> {
    return admitKernelResult(minimumSnapPrepare(keys));
  }
}
