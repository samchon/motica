import type { IAutoMovieConstructionBandEdge, IAutoMovieSolidCycle } from "@automovie/interface";

import type { IConstructionSplitRealizeEndsResult } from "./IConstructionSplitRealizeEndsResult";

/*
 * The exact readers of a carried band's child seam
 * (`IAutoMovieSolidCycle.IExact`): the band's end cycle maps a point past its
 * end to the child's rail at its clock's correspondence, and the child's rail
 * cycle maps a point past the rail to the band's end at the clock whose rail
 * point stands at its phase. Without a carried edge both cycles read their
 * chords, as before.
 */
export function constructionSplitRealizeEnds(
  edge: IAutoMovieConstructionBandEdge | undefined,
  count: number,
  length: number,
): IConstructionSplitRealizeEndsResult {
  if (edge === undefined) return { band: {}, child: {} };
  return {
    band: {
      exact: {
        count,
        across: (_: number, v: number): ReturnType<IAutoMovieSolidCycle.IExact["across"]> => edge.rail(v),
      },
    },
    child: {
      exact: {
        count,
        across: (_: number, v: number): ReturnType<IAutoMovieSolidCycle.IExact["across"]> => ({
          success: true,
          value: { u: length, v: edge.clock(v) },
        }),
      },
    },
  };
}
