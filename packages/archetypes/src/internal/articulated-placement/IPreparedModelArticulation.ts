import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { IArticulationPartOwner } from "./IArticulationPartOwner";
import type { IArticulationPosedState } from "./IArticulationPosedState";

/** The shared index and state reader for one model's rested geometry. */
export interface IPreparedModelArticulation {
  readonly byId: ReadonlyMap<string, number>;
  readonly partOwners: ReadonlyMap<string, IArticulationPartOwner>;
  readonly project: (
    state: ReadonlyMap<string, number>,
  ) => AutoMovieArchetype.IAdmission<IArticulationPosedState>;
}
