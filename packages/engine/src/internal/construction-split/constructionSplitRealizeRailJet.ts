import type { IAutoMovieConstructionSkinCut } from "@automovie/interface";

import type { IConstructionSplitRealizeRail } from "./IConstructionSplitRealizeRail";

/*
 * A child's native station and its first two phase derivatives: the cut's, or
 * the one station's with zero derivatives.
 */
export function constructionSplitRealizeRailJet(rail: IConstructionSplitRealizeRail): IAutoMovieConstructionSkinCut.ICut["at"] {
  return rail.cut?.at ?? (() => ({ success: true, value: { station: rail.station, first: 0, second: 0 } }));
}
