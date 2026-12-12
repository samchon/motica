import { AutoMovieArchetypeEquine } from "../../animals/AutoMovieArchetypeEquine";
import { AutoMovieArchetypePony } from "../../animals/AutoMovieArchetypePony";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { equidEquineArchetype } from "../equine-equipment/equidEquineArchetype";
import { PONY_RECIPE_ARCHETYPE } from "./PONY_RECIPE_ARCHETYPE";
import { PONY_RECIPE_MEASURES } from "./PONY_RECIPE_MEASURES";
import { profilePonyRecipe } from "./profilePonyRecipe";

/**
 * A pony of a measured breed, with its tack: the horse's build
 * (`AutoMovieArchetypeEquine.equid`) at that breed's size and proportions,
 * under a riding saddle, in a driving harness or under a pack saddle, with the
 * horse's contacts.
 */
export function createPonyArchetype(
  params: AutoMovieArchetypePony.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeEquine.Affordance,
  AutoMovieArchetypeEquine.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeEquine.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeEquine.Dimension>(
      PONY_RECIPE_ARCHETYPE,
      AutoMovieArchetypeEquine.UNITS,
      seed,
      params,
      errors,
    );
  const breed: AutoMovieArchetypeDrawSession.IModel<
    AutoMovieArchetypePony.Breed,
    AutoMovieArchetypeEquine.Dimension
  > = draw.model<AutoMovieArchetypePony.Breed>(
    "breed",
    params.breed,
    PONY_RECIPE_MEASURES,
  );
  return equidEquineArchetype(
    breed.name === undefined ? undefined : profilePonyRecipe(breed.name, breed.figures),
    params,
    draw,
    errors,
  );
}
