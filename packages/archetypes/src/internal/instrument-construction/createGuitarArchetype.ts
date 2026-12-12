import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeGuitar } from "../../music/AutoMovieArchetypeGuitar";
import { guitarStringedConstruction } from "../stringed-instruments/guitarStringedConstruction";
import { createInstrumentBuild as instrumentBuildCreate } from "./createInstrumentBuild";

/** A steel-string guitar with numbered fret and string contacts. */
export function createGuitarArchetype(
  params: AutoMovieArchetypeGuitar.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeGuitar.Affordance,
  AutoMovieArchetypeGuitar.Dimension
> {
  return instrumentBuildCreate<AutoMovieArchetypeGuitar.Affordance>(
    "guitar",
    "guitar",
    params,
    seed,
    guitarStringedConstruction,
  );
}
