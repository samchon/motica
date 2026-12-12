import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeClub } from "../../weapons/AutoMovieArchetypeClub";
import { createBaseballBatArchetype } from "../stage-prop-geometry/createBaseballBatArchetype";
import { createPracticeBatonArchetype } from "../stage-prop-geometry/createPracticeBatonArchetype";
import { refuseArchetypeVariant } from "./refuseArchetypeVariant";

/** Reads a saved club recipe using its canonical producer. */
export function createClubArchetype(
  params: AutoMovieArchetypeClub.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeClub.Affordance,
  AutoMovieArchetypeClub.Dimension
> {
  const kind: AutoMovieArchetypeClub.Kind = params.kind;
  if (!Object.hasOwn(PRODUCERS, kind))
    return refuseArchetypeVariant("club", "kind", kind, PRODUCERS);
  return PRODUCERS[kind](params, seed);
}

const PRODUCERS: Readonly<Record<
  AutoMovieArchetypeClub.Kind,
  (
    params: AutoMovieArchetypeClub.IParams,
    seed?: number,
  ) => AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeClub.Affordance,
    AutoMovieArchetypeClub.Dimension
  >
>> = {
  bat: createBaseballBatArchetype,
  baton: createPracticeBatonArchetype,
};
