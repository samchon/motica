import type {
  IAutoMovieConstructionSplitSeam,
  IAutoMovieConstructionBandEdge,
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { AutoMovieEngineSolidVector } from "../../geometry/AutoMovieEngineSolidVector";
import type { IRoundSplitBandFork } from "../solid-construction/IRoundSplitBandFork";
import { constructionSplitRealizeOnRing } from "./constructionSplitRealizeOnRing";
import { constructionSplitRealizeOnSeam } from "./constructionSplitRealizeOnSeam";

/*
 * The loop of a band of a split in two as one curve of its clock, by the law
 * its columns are placed with (`AutoMovieEngineConstructionSplitBand.create`): over
 * the first half turn the host's arc at a phase linear in the clock, over the
 * second the seam at an arclength share linear in the clock from the arc's end
 * back to its start.
 */
interface IChordLoop {
  at: IAutoMovieConstructionBandEdge.Loop;
  forks: readonly IRoundSplitBandFork[];
}

export function constructionSplitRealizeChordLoop(
  host: IAutoMovieSolidSurface,
  station: number,
  arc: [number, number],
  curve: IAutoMovieConstructionSplitSeam.ISeam,
): IAutoMovieResult<IChordLoop, IAutoMovieGeometryError, null> {
  const turn: number = 2 * Math.PI;
  const [alpha, beta] = arc;
  const hostRate: number = (beta - alpha) / Math.PI;
  const first = constructionSplitRealizeOnRing(host, station, alpha, hostRate);
  if (!first.success) return first;
  const last = constructionSplitRealizeOnRing(host, station, beta, hostRate);
  if (!last.success) return last;
  const reversed: boolean =
    AutoMovieEngineSolidVector.norm(AutoMovieEngineSolidVector.sub(curve.ends[0], last.value.p)) >
    AutoMovieEngineSolidVector.norm(AutoMovieEngineSolidVector.sub(curve.ends[0], first.value.p));
  const seamRate: number = (reversed ? -1 : 1) / Math.PI;
  const at: IAutoMovieConstructionBandEdge.Loop = (clock) => {
    const x: number = (((clock % turn) + turn) % turn) / Math.PI;
    if (x === 0) return first;
    if (x === 1) return last;
    if (x < 1)
      return constructionSplitRealizeOnRing(host, station, alpha + (beta - alpha) * x, hostRate);
    return { success: true, value: constructionSplitRealizeOnSeam(
      curve,
      reversed ? 2 - x : x - 1,
      seamRate,
    ) };
  };
  const forks: readonly IRoundSplitBandFork[] = [
    {
      clock: 0,
      before: constructionSplitRealizeOnSeam(curve, reversed ? 0 : 1, seamRate),
      after: first.value,
      rightAtKnot: true,
    },
    {
      clock: Math.PI,
      before: last.value,
      after: constructionSplitRealizeOnSeam(curve, reversed ? 1 : 0, seamRate),
      rightAtKnot: false,
    },
  ];
  return { success: true, value: { at, forks } };
}
