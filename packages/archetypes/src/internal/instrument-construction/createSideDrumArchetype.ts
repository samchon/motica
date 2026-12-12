import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeSideDrum } from "../../music/AutoMovieArchetypeSideDrum";
import { sideDrumMarchingConstruction } from "../percussion-geometry/sideDrumMarchingConstruction";
import { createInstrumentBuild as instrumentBuildCreate } from "./createInstrumentBuild";

/** A side drum with separate batter-head and carrier contacts. */
export function createSideDrumArchetype(
  params: AutoMovieArchetypeSideDrum.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeSideDrum.Affordance,
  AutoMovieArchetypeSideDrum.Dimension
> {
  return instrumentBuildCreate<AutoMovieArchetypeSideDrum.Affordance>(
    "sideDrum",
    "side drum",
    params,
    seed,
    sideDrumMarchingConstruction,
  );
}
