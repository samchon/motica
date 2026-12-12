import type { AutoMovieArchetypeQuadruped } from "../animals/AutoMovieArchetypeQuadruped";
import type { AutoMovieArchetypeCloth } from "../props/AutoMovieArchetypeCloth";
import type { AutoMovieArchetypeCord } from "../props/AutoMovieArchetypeCord";
import type { AutoMovieArchetypeArmour } from "../weapons/AutoMovieArchetypeArmour";

/**
 * The producer records an archetype may carry, by kind: what a producer family
 * built its model from, published with the model so a reader takes it from the
 * model. Each record is discriminated by a `kind` equal to its key.
 */
export interface IAutoMovieArchetypeRecords {
  /** The fitted body measure and shell height of a costume armour piece. */
  armour: AutoMovieArchetypeArmour.IRecord;

  /** The rest panel, thickness, areal mass and optional flag hoist. */
  cloth: AutoMovieArchetypeCloth.IRecord;

  /** The rest centreline, diameter and mass per metre. */
  cord: AutoMovieArchetypeCord.IRecord;

  /** A quadruped's species and barrel from its neutral rig. */
  quadruped: AutoMovieArchetypeQuadruped.IRecord;
}
