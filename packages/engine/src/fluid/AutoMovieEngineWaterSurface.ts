import type {
  IAutoMovieResult,
  IAutoMovieMotionGround,
  IAutoMovieVector3,
  IAutoMovieWaterSurfaceGerstner,
  IAutoMovieWaterSurfaceSea,
} from "@automovie/interface";

import { prepareWaterSurface } from "../internal/water-surface/prepareWaterSurface";
import { admitKernelResult } from "../internal/validation-shared/admitKernelResult";
import type { IAutoMovieEngineKernelError } from "../motion/IAutoMovieEngineKernelError";

/**
 * Deep-water gravity waves. Use `ground(t)` to bind the surface for a hull
 * fit, or `particle` to follow a point from its rest coordinates.
 */
export namespace AutoMovieEngineWaterSurface {
  /** The surface at a plan point and second. */
  export interface ISample {
    /** World metres along +Y. */
    height: number;

    /** The unit normal, upward. */
    normal: IAutoMovieVector3;

    /** The water's velocity there, metres per second. */
    velocity: IAutoMovieVector3;
  }

  /** A surface prepared once. */
  export interface IPrepared {
    /**
     * Height, normal and particle velocity at world horizontal coordinates.
     *
     * @throws RangeError If the phase or upward normal is unrepresentable,
     *   or the inverse cannot meet its residual target.
     */
    at: (x: number, z: number, t: number) => ISample;

    /**
     * World position of the particle whose rest coordinates are `x`, `z`.
     *
     * @throws RangeError If the phase or horizontal position is unrepresentable.
     */
    particle: (x: number, z: number, t: number) => IAutoMovieVector3;

    /**
     * Bind one film second for repeated world horizontal surface queries.
     *
     * The resulting reads use the same residual target as `at`.
     *
     * @throws RangeError If the bound time gives an unrepresentable phase.
     *   Ground reads can likewise throw for an unrepresentable phase or
     *   normal, or an inverse that cannot meet its target.
     */
    ground: (t: number) => IAutoMovieMotionGround;

    /** Sum of the wave amplitudes, an upper bound in metres above rest. */
    crest: number;
  }

  /** Why a surface is refused. */
  export type RefusalKind = "waves" | "steepness" | "spectrum";

  /**
   * Prepare authored waves in the phase convention `k · x - ωt + phase`,
   * with phase zero at a crest. Positions use metres and reads use film seconds.
   *
   * Nonnegative steepnesses must sum to less than one. In exact arithmetic
   * this gives a globally invertible horizontal map with an upward normal.
   * Eulerian reads resolve the rest coordinates to film position resolution
   * and limit the phase error at the highest wavenumber to film angle
   * resolution. Zero-steepness waves leave those coordinates unchanged.
   *
   * Preparation bounds the whole field by summing the magnitudes of the
   * sinusoid coefficients for height, displacement, slope and velocity.
   * The bounds are conservative over all phases and rely on no cancellation.
   * Preparation and forward reads are linear in the wave count. An inverse
   * trial evaluates only waves with horizontal displacement.
   *
   * @see {@link https://jtessen.people.clemson.edu/reports/papers_files/coursenotes2004.pdf#page=7 | Tessendorf, Simulating Ocean Water (2004), §4.1}
   * @see {@link https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-1-effective-water-simulation-physical-models | Finch, GPU Gems (2004), §1.2.3}
   * Wind seas use the Phillips long-wave cutoff, the fully developed sea
   * tail coefficient 0.0081, and forward cosine-squared directional energy.
   * The shortest wavelength truncates the band. Choppiness scales horizontal
   * displacement, limited to keep the horizontal map invertible.
   * @see {@link https://github.com/blender/blender/blob/2cf106e232cc15a1ce7848a16ec3a9c09bcc17ed/source/blender/blenkernel/intern/ocean.cc#L85 | Blender Phillips spectrum}
   */
  export function prepare(
    sea: IAutoMovieWaterSurfaceGerstner | IAutoMovieWaterSurfaceSea,
  ): IAutoMovieResult<IPrepared, IAutoMovieEngineKernelError<RefusalKind>, null> {
    return admitKernelResult(prepareWaterSurface(sea));
  }
}
