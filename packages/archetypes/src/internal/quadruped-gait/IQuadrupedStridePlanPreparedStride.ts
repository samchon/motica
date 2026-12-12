import type { AutoMovieArchetypeQuadrupedGait } from "../../animals/AutoMovieArchetypeQuadrupedGait";
import type { IQuadrupedStridePlanStride } from "./IQuadrupedStridePlanStride";

/** One decided stride together with its prepared clock. */
export interface IQuadrupedStridePlanPreparedStride extends IQuadrupedStridePlanStride {
  timing: (t: number) => AutoMovieArchetypeQuadrupedGait.ITiming;
}
