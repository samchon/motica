import { AutoMovieArchetypeEquine } from "../../animals/AutoMovieArchetypeEquine";
import { AutoMovieArchetypeMule } from "../../animals/AutoMovieArchetypeMule";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { equidEquineArchetype } from "../equine-equipment/equidEquineArchetype";
import { MULE_RECIPE_ARCHETYPE } from "./MULE_RECIPE_ARCHETYPE";
import { MULE_RECIPE_MEASURES } from "./MULE_RECIPE_MEASURES";
import { profileMuleRecipe } from "./profileMuleRecipe";

/**
 * A mule with its tack: the horse's build (`AutoMovieArchetypeEquine.equid`) at
 * a mule's size, under a riding saddle, in a driving harness or under a pack
 * saddle, with the horse's contacts.
 */
export function createMuleArchetype(
  params: AutoMovieArchetypeMule.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeEquine.Affordance,
  AutoMovieArchetypeEquine.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeEquine.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeEquine.Dimension>(
      MULE_RECIPE_ARCHETYPE,
      AutoMovieArchetypeEquine.UNITS,
      seed,
      params,
      errors,
    );
  const sex: AutoMovieArchetypeDrawSession.IModel<
    AutoMovieArchetypeMule.Sex,
    AutoMovieArchetypeEquine.Dimension
  > = draw.model<AutoMovieArchetypeMule.Sex>(
    "sex",
    params.sex,
    MULE_RECIPE_MEASURES,
  );
  return equidEquineArchetype(
    sex.name === undefined ? undefined : profileMuleRecipe(sex.figures, sex.name),
    params,
    draw,
    errors,
  );
}
