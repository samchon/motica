import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";

/**
 * Data contracts of a flexible line hung between two points under gravity: a
 * rein, a lead rope, a trace, a leash or a cable.
 *
 * `AutoMovieEngineMotionCatenary.prepare` reads them. A slack line takes the
 * catenary `y = a cosh(x / a)` in the vertical plane through its ends; a line
 * no longer than the straight distance between its ends is taut and straight.
 */
export namespace IAutoMovieMotionCatenary {
  /** A line to hang. */
  export interface IProps {
    /** One end, world metres. */
    from: IAutoMovieVector3;

    /** The other end, world metres. */
    to: IAutoMovieVector3;

    /**
     * The line's length, metres; positive.
     *
     * @exclusiveMinimum 0
     */
    length: number;
  }

  /** A hung line. */
  export interface ICurve {
    /**
     * Whether the line is taut: its length is no more than the distance
     * between its ends, so it runs straight from `from` to `to`.
     */
    taut: boolean;

    /**
     * The catenary's parameter `a`, metres: the radius of curvature at its
     * vertex, the horizontal tension over the weight per metre. `Infinity`
     * for a taut line and 0 for a slack line whose ends are vertically
     * aligned, which hangs doubled.
     */
    parameter: number;

    /**
     * The line's lowest point, world metres: the vertex, or the lower end when
     * the vertex lies beyond it.
     */
    lowest: IAutoMovieVector3;

    /**
     * The point at a share of the line's length from `from`, world metres:
     * 0 is `from` and 1 is `to`; a taut line divides the straight distance.
     *
     * @param share Share of the length, in `[0, 1]`.
     * @returns The point.
     */
    point: (share: number) => IAutoMovieVector3;

    /**
     * The unit tangent at a share of the line's length, pointing from `from`
     * toward `to` along the line.
     *
     * @param share Share of the length, in `[0, 1]`.
     * @returns The unit tangent.
     */
    tangent: (share: number) => IAutoMovieVector3;
  }
}
