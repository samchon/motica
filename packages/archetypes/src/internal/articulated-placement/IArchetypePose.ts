import type { IAutoMovieAffordance } from "@automovie/interface";

import type { AutoMovieArchetypeArticulation } from "../../core/AutoMovieArchetypeArticulation";

/** The posed model with its specific affordance identifiers preserved. */
export interface IArchetypePose<Id extends string>
  extends Omit<AutoMovieArchetypeArticulation.IResult, "affordances"> {
  affordances: IAutoMovieAffordance<Id>[];
}
