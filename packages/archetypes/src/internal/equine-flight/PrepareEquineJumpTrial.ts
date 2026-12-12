import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { IQuadrupedStridePlanMoved } from "../quadruped-gait/IQuadrupedStridePlanMoved";
import type { IEquineJumpFlight } from "./IEquineJumpFlight";
import type { IEquineJumpTrial } from "./IEquineJumpTrial";

/** Assemble the approach with moved landings and an optional flight hold. */
export type PrepareEquineJumpTrial = (
  moved: readonly IQuadrupedStridePlanMoved[],
  flight: IEquineJumpFlight | undefined,
) => AutoMovieArchetype.IAdmission<IEquineJumpTrial>;
