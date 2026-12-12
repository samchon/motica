import type { IAutoMovieArchetypeError } from "@automovie/interface";

import type { IHumanObjectPointResult } from "./IHumanObjectPointResult";

/** A declared point and its optional articulation reader. */
export interface IHumanObjectPointReader {
  rest: IHumanObjectPointResult;
  articulated: ((travel: Readonly<Record<string, number>>, report?: (finding: IAutoMovieArchetypeError) => void) => IHumanObjectPointResult) | undefined;
}
