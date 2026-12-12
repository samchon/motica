import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeUprightPiano } from "../../music/AutoMovieArchetypeUprightPiano";
import { uprightPianoKeyboardConstruction } from "../keyboard-mechanisms/uprightPianoKeyboardConstruction";
import { createInstrumentBuild as instrumentBuildCreate } from "./createInstrumentBuild";

/** An upright piano with articulating keys, fallboard and damper pedal. */
export function createUprightPianoArchetype(
  params: AutoMovieArchetypeUprightPiano.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeUprightPiano.Affordance,
  AutoMovieArchetypeUprightPiano.Dimension
> {
  return instrumentBuildCreate<AutoMovieArchetypeUprightPiano.Affordance>(
    "uprightPiano",
    "upright piano",
    params,
    seed,
    uprightPianoKeyboardConstruction,
  );
}
