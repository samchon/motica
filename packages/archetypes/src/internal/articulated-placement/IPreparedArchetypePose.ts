import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeArticulation } from "../../core/AutoMovieArchetypeArticulation";
import type { IArchetypePose } from "./IArchetypePose";

/** One model's complete and selected pose preparation on the same travels. */
export interface IPreparedArchetypePose<Id extends string> {
  (travels: ReadonlyMap<string, number>): AutoMovieArchetype.IAdmission<IArchetypePose<Id>>;
  readonly project: AutoMovieArchetypeArticulation.Project;
}
