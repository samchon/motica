import type { AutoMovieArchetypeSanitary } from "../../architecture/AutoMovieArchetypeSanitary";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { SANITARY_PRODUCERS } from "./SANITARY_PRODUCERS";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";

/** Read a saved sanitary recipe and call the corresponding fixed producer. */
export function createSanitaryArchetype(
  params: AutoMovieArchetypeSanitary.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeSanitary.Affordance,
  AutoMovieArchetypeSanitary.Dimension
> {
  const kind: AutoMovieArchetypeSanitary.Kind = params.kind;
  if (!Object.hasOwn(SANITARY_PRODUCERS, kind))
    return refuseArchetypeVariant("sanitary", "kind", kind, SANITARY_PRODUCERS);
  return SANITARY_PRODUCERS[kind](params, seed);
}
