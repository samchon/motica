import type { IAutoMoviePatternCandidate } from "./IAutoMoviePatternCandidate";
import type { IAutoMoviePatternPoint } from "./IAutoMoviePatternPoint";
import type { IAutoMovieSurfacePatternZone } from "./IAutoMovieSurfacePatternZone";

/**
 * The author's own module program, run once per lattice cell.
 *
 * This is the whole of what the engine does not decide. Square, running bond,
 * herringbone, chevron, radial and invented patterns are all this one function
 * written differently. The engine hands over a cell and takes back the modules
 * the author puts in it. Nothing here is a preset, because a catalogue of bonds
 * is content, and content is the customer's.
 *
 * The function must be pure: the same cell must always produce the same
 * modules. Otherwise the pipeline loses its determinism at this boundary.
 *
 * `AutoMovieEngineSurfaceMaterial.generateAutoMovieSurfacePattern` calls it
 * rows outermost and columns innermost over the zone's region bounds widened by
 * the zone's `reach`, at most `AutoMovieEngineMaxPatternCells` cells per zone.
 * The run throws on the first returned candidate that fails a check. Each needs
 * a non-blank id unique in its zone, a positive size, and every corner within
 * `reach` of the cell origin.
 */
export type AutoMovieSurfacePatternGenerator = (
  cell: AutoMovieSurfacePatternGenerator.ICell,
) => readonly IAutoMoviePatternCandidate[];

/** The lattice cell a surface pattern generator receives. */
export namespace AutoMovieSurfacePatternGenerator {
  /**
   * One lattice cell handed to the generator, in face-local coordinates.
   *
   * The cell's origin is the zone origin plus `column` and `row` whole periods.
   */
  export interface ICell {
    /**
     * Integer lattice column along the face's U axis.
     *
     * @multipleOf 1
     */
    column: number;

    /**
     * Integer lattice row along the face's V axis.
     *
     * @multipleOf 1
     */
    row: number;

    /** The cell's own origin in face-local metres. */
    origin: IAutoMoviePatternPoint;

    /** The zone's lattice period in metres, a fresh copy per call. */
    period: IAutoMovieSurfacePatternZone.IPeriod;
  }
}
