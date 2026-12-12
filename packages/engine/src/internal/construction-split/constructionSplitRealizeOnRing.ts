import type {
  IAutoMovieConstructionBandEdge,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { AutoMovieEngineSolidVector } from "../../geometry/AutoMovieEngineSolidVector";

/*
 * The host's end ring at a phase that runs at `rate` radians per radian of
 * clock, as a loop point.
 */
export function constructionSplitRealizeOnRing(
  host: IAutoMovieSolidSurface,
  station: number,
  phase: number,
  rate: number,
): ReturnType<IAutoMovieConstructionBandEdge.Loop> {
  const sampled = host.jet(station, phase);
  if (!sampled.success) return sampled;
  const j: IAutoMovieSolidSurface.IJet = sampled.value;
  return { ...sampled, value: {
    p: j.p,
    d1: AutoMovieEngineSolidVector.scale(j.v, rate),
    d2: AutoMovieEngineSolidVector.scale(j.vv, rate * rate),
  } };
}
