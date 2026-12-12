import type { IAutoMovieTransform } from "../geometry/IAutoMovieTransform";
import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { IAutoMovieConstraintError } from "../errors/IAutoMovieConstraintError";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieMotionConveyorLevel } from "./IAutoMovieMotionConveyorLevel";
import type { IAutoMovieMotionConveyorTangent } from "./IAutoMovieMotionConveyorTangent";

/**
 * Data and callback contracts of a conveyor: links carried around a closed
 * path by one band travel, such as escalator treads, moving walkway pallets,
 * a handrail, a chain lift, a ski lift or a tank track.
 *
 * `AutoMovieEngineMotionConveyor.prepare` reads them. Every point of the band
 * is at loop station `(station + travel(t)) mod length`, so all links move
 * together and the band never drifts from its path.
 */
export namespace IAutoMovieMotionConveyor {
  /** How the links turn along the path. */
  export type IOrientation =
    | IAutoMovieMotionConveyorLevel
    | IAutoMovieMotionConveyorTangent;

  /** A conveyor to prepare. */
  export interface IProps {
    /**
     * The closed path's vertices in the conveyor's frame, metres, in the
     * direction of travel; the last joins the first. Round a sprocket by
     * giving its arc as vertices.
     */
    path: readonly IAutoMovieVector3[];

    /**
     * The band's travel at a film second, metres along the path: the integral
     * of the band speed, such as `speed × seconds` for a constant band.
     * Negative runs it backward.
     */
    travel: (t: number) => number;

    /** How the links turn along the path. */
    orientation: IOrientation;
  }

  /** A prepared conveyor. */
  export interface IPrepared {
    /** The loop's length, metres. */
    length: number;

    /**
     * Prepare the frame of the band point that sits at a loop station at zero
     * travel, in the conveyor's frame. Space `n` links at stations `i × length /
     * n`.
     *
     * @param station Metres along the path from its first vertex.
     * @returns The reader of a film second: the band point's frame, a pure
     *   function of time.
     */
    frame: (station: number) => (t: number) => IAutoMovieTransform;

    /**
     * Prepare the frames of many band points at once, such as the shoes of a
     * track or the treads of an escalator. Each frame equals the one `frame`
     * gives for the same station, bit for bit.
     *
     * Each read takes the travel once and searches for the first point's
     * segment once. It then walks forward to the other points' segments,
     * wrapping once at the loop's end. A read costs one search plus a walk of
     * at most the point and segment counts, against one travel read and one
     * search for every point when each point has its own `frame`.
     *
     * @param stations The points' loop stations at zero travel, metres along
     *   the path from its first vertex: ascending, in `[0, length)`.
     * @returns The reader of a film second: each point's frame, in the
     *   stations' order.
     */
    prepareStations: (
      stations: readonly number[],
    ) => (t: number) => readonly IAutoMovieTransform[];
  }

  /** The prepared conveyor or a finding about its authored loop. */
  export type IResult = IAutoMovieResult<IPrepared, IAutoMovieConstraintError, null>;
}
