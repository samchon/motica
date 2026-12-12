import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import type { AutoMovieArchetypeClub } from "../../weapons/AutoMovieArchetypeClub";

/**
 * What draw prepares for its caller.
 */
export interface IClubBuildDrawResult<Id extends AutoMovieArchetypeClub.Affordance> {
  /**
   * The prepared `builder` this call returns.
   */
  builder: AutoMovieArchetypeBuilder<
    Id,
    AutoMovieArchetypeClub.Dimension
  >;

  /**
   * The prepared `d` this call returns.
   */
  d: Partial<Record<AutoMovieArchetypeClub.Dimension, number>>;
}
