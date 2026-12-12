import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { IAutoMovieResolvedBones } from "../pose/IAutoMovieResolvedBones";

/** Still water under a horizontal plane. */
export interface IAutoMovieMotionHumanWater {
  /** The surface's height, world metres. */
  surface: number;

  /**
   * Positive density in kg/m³. Omit to use 1,000 kg/m³.
   *
   * @exclusiveMinimum 0
   */
  density?: number;

  /**
   * Blade area in square metres per foot. The blade lies along the sole.
   * Omit or set to zero for bare feet.
   */
  fins?: number;
}

/** Operation-local contracts supporting IAutoMovieMotionHumanWater. */
export namespace IAutoMovieMotionHumanWater {
  /** Prescribed bone motion for a stroke starting from rest. */
  export interface IStroke {
    /**
     * Positive duration in seconds.
     *
     * @exclusiveMinimum 0
     */
    duration: number;

    /** World horizontal unit heading. */
    direction: IAutoMovieVector3;

    /**
     * Resolved bones at local second `t` in `[0, duration]`. Hold the root in
     * place at its authored depth and stop the prescribed motion at both ends.
     */
    bonesAt: (t: number) => IAutoMovieResolvedBones;
  }

  /** The water's summed forces on a posed body. */
  export interface ISum {
    /** Buoyancy, world newtons. */
    buoyancy: IAutoMovieVector3;

    /** Drag, world newtons. */
    drag: IAutoMovieVector3;

    /** The submerged volume, m³. */
    submerged: number;

    /** The body's whole volume, m³. */
    volume: number;
  }
}
