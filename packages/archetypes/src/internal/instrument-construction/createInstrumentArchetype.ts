import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeInstrument } from "../../music/AutoMovieArchetypeInstrument";
import { INSTRUMENT_PRODUCERS } from "./INSTRUMENT_PRODUCERS";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";

/** Reads a saved instrument recipe using its canonical producer. */
export function createInstrumentArchetype(
  params: AutoMovieArchetypeInstrument.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeInstrument.Affordance,
  AutoMovieArchetypeInstrument.Dimension
> {
  const kind: AutoMovieArchetypeInstrument.Kind = params.kind;
  if (!Object.hasOwn(INSTRUMENT_PRODUCERS, kind))
    return refuseArchetypeVariant("instrument", "kind", kind, INSTRUMENT_PRODUCERS);
  return INSTRUMENT_PRODUCERS[kind](params, seed);
}
