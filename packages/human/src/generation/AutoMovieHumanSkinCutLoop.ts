import type { IAutoMovieGeometryError, IAutoMovieResult } from "@automovie/interface";

import { humanSkinCutLoopShares } from "../internal/body-surface/skin-cut-loop/humanSkinCutLoopShares";

/**
 * A join's loop as a face's skin cut by a declared surface: the shares of a port loop (`IAutoMovieConstructionPort.ILoop.shape`) at
 * which the skin, followed outward from the loop's centre along each column's ray of the chart, crosses the surface.
 *
 * The surface is a signed measure of a point, negative on the part's side and zero on the surface, fixed in a frame of the skeleton
 * (a plane, a cylinder about an axis, a wedge about a line), so the loop follows the person and the pose and is never a table read off
 * one figure (`packages/human/.agents/skills/construction/SKILL.md`, Connections). The loop it gives is star-shaped about the centre by construction: one
 * crossing a ray, the first from the centre.
 */
export namespace AutoMovieHumanSkinCutLoop {
  /** A point, mm. */
  export type V3 = [number, number, number];

  /** A point on the face's chart, in coordinates `u` and `v`. */
  export interface IChartPoint {
    /** The chart's `u` coordinate. */
    u: number;

    /** The chart's `v` coordinate. */
    v: number;
  }

  /** The ellipse's half axes along chart coordinates `u` and `v`. */
  export interface IChartSemiAxes {
    /** The half axis along `u`. */
    u: number;

    /** The half axis along `v`. */
    v: number;
  }

  /** What the cut is read from. */
  export interface IInput {
    /** The face's skin at a chart point. */
    point: (u: number, v: number) => V3;

    /** The loop's centre on the chart, on the part's side of the surface. */
    centre: IChartPoint;

    /** The ellipse the shares scale, in the chart's own units, positive. */
    semi: IChartSemiAxes;

    /** +1 or -1: the second chart coordinate's sense of increasing clock, as the loop's. */
    sense: 1 | -1;

    /** Columns: the shares are read at the clocks `2 pi k / count`. */
    count: number;

    /** The surface: negative on the part's side, zero on it. */
    side: (p: V3) => number;

    /** The largest share a crossing is sought at. */
    reach: number;
  }

  /**
   * The loop's shares, or the premise that failed: the centre not on the part's side, or a ray that does not cross the surface within
   * reach, named by its clock.
   *
   * Each ray is walked outward in `STEPS` equal steps to the first change of sign and the crossing is closed in by bisection to the
   * rounding of the share, so a share is the first crossing from the centre and nothing is interpolated between columns.
   */
  export function shares(input: IInput): IAutoMovieResult<number[], IAutoMovieGeometryError, null> {
    return humanSkinCutLoopShares(input);
  }
}
