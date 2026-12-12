import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeViolin } from "../../music/AutoMovieArchetypeViolin";
import { violinStringedConstruction } from "../stringed-instruments/violinStringedConstruction";
import { createInstrumentBuild as instrumentBuildCreate } from "./createInstrumentBuild";

/** A violin with four bowed-string contacts and a neck grasp. */
export function createViolinArchetype(
  params: AutoMovieArchetypeViolin.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeViolin.Affordance,
  AutoMovieArchetypeViolin.Dimension
> {
  return instrumentBuildCreate<AutoMovieArchetypeViolin.Affordance>(
    "violin",
    "violin",
    params,
    seed,
    violinStringedConstruction,
  );
}
