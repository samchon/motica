import type {
  IAutoMovieResult,
  IAutoMovieConstructionSeed,
  IAutoMovieConstructionSeedTrace,
  IAutoMovieSolidIntersection,
  IAutoMovieSolidSurface,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { CONSTRUCTION_SEEDS_GRID } from "../internal/solid-construction/CONSTRUCTION_SEEDS_GRID";
import { CONSTRUCTION_SEEDS_STEPS } from "../internal/solid-construction/CONSTRUCTION_SEEDS_STEPS";
import { createConstructionSeeds } from "../internal/solid-construction/createConstructionSeeds";

/**
 * A join's seed record as the trace's seed
 * (`IAutoMovieSolidIntersection.IInput.seed`), in millimetres.
 *
 * A point seed is its two chart points. A search seed walks the part face's
 * station line at its phase (or, with `phases`, each of that many lines round
 * the part in turn, its phase's first) between its two shares, takes each
 * step's foot on the host face and solves `P(s, phase) = H(y, theta)` for `(s,
 * y, theta)` by safeguarded Newton. The first locally converged meeting inside
 * the part shares and the actual host domain, on the first line that has one,
 * is the seed, with that line's phase. This bounded local search does not
 * certify every crossing or geometric absence.
 */
export namespace AutoMovieEngineConstructionSeeds {
  /** Newton steps of one meeting solve. */
  export const STEPS: number = CONSTRUCTION_SEEDS_STEPS;

  /** Stations and phases of the coarse grid a step's first foot starts from. */
  export const GRID: [number, number] = CONSTRUCTION_SEEDS_GRID;

  /**
   * The trace's seed.
   *
   * @param seed The seed record, metres.
   * @param part The part face's surface.
   * @param layers The part chain's layer stations, mm, increasing.
   * @param host The host face's surface.
   * @param face The host face's index in the host atlas.
   * @param tolerance Largest gap accepted at the meeting, mm.
   * @param trace Optional nonthrowing observer of detached actual
   *   candidate/Newton states; absent, no snapshots are made.
   * @returns The seed, or the premise the search broke.
   *
   *   Point mode converts chart lengths without checking a meeting. Search mode
   *   is a finite local search over one station line, or `phases` lines round
   *   the part in a fixed order; its failure names nonconvergence or
   *   inadmissible meetings rather than certifying absence of every crossing.
   */
  export function create(
    seed: IAutoMovieConstructionSeed,
    part: IAutoMovieSolidSurface,
    layers: readonly number[],
    host: IAutoMovieSolidSurface,
    face: number,
    tolerance: number,
    trace?: IAutoMovieConstructionSeedTrace.Sink,
  ): IAutoMovieResult<IAutoMovieSolidIntersection.IInput["seed"], IAutoMovieGeometryError, null> {
    return createConstructionSeeds(
      seed,
      part,
      layers,
      host,
      face,
      tolerance,
      trace,
    );
  }
}
