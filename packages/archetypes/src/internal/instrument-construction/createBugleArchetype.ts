import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBugle } from "../../music/AutoMovieArchetypeBugle";
import { bugleMarchingConstruction } from "../percussion-geometry/bugleMarchingConstruction";
import { createInstrumentBuild as instrumentBuildCreate } from "./createInstrumentBuild";

/** A bugle with a hand grip and lip socket. */
export function createBugleArchetype(
  params: AutoMovieArchetypeBugle.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeBugle.Affordance,
  AutoMovieArchetypeBugle.Dimension
> {
  return instrumentBuildCreate<AutoMovieArchetypeBugle.Affordance>(
    "bugle",
    "bugle",
    params,
    seed,
    bugleMarchingConstruction,
  );
}
