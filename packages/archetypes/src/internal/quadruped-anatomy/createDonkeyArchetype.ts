import { AutoMovieArchetypeEquine } from "../../animals/AutoMovieArchetypeEquine";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { equidEquineArchetype } from "../equine-equipment/equidEquineArchetype";
import { DONKEY_ARCHETYPE } from "./DONKEY_ARCHETYPE";
import { DONKEY_PROFILE } from "./DONKEY_PROFILE";

/**
 * A donkey with its tack: the horse's build (`AutoMovieArchetypeEquine.equid`)
 * at a donkey's size and proportions, under a riding saddle, in a driving
 * harness or under a pack saddle, with the horse's contacts.
 */
export function createDonkeyArchetype(
  params: AutoMovieArchetypeEquine.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeEquine.Affordance,
  AutoMovieArchetypeEquine.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  return equidEquineArchetype(
    DONKEY_PROFILE,
    params,
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeEquine.Dimension>(
      DONKEY_ARCHETYPE,
      AutoMovieArchetypeEquine.UNITS,
      seed,
      params,
      errors,
    ),
    errors,
  );
}
