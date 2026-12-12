import { AutoMovieArchetypeEquine } from "../../animals/AutoMovieArchetypeEquine";
import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { equidEquineArchetype } from "../equine-equipment/equidEquineArchetype";
import { HORSE_PROFILE } from "../quadruped-anatomy/HORSE_PROFILE";
import { shapeEquineGaitedProfileArchetype } from "./shapeEquineGaitedProfileArchetype";
import { shapeEquineIcelandicProfile } from "./shapeEquineIcelandicProfile";

/**
 * A horse with its tack: a coarse body of one bar per bone, under a riding
 * saddle with stirrups, reins and a lead rope, in a driving harness, under a
 * pack saddle with a lead rope, or without tack.
 */
export function createHorseArchetype(
  params: AutoMovieArchetypeHorse.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeEquine.Affordance,
  AutoMovieArchetypeEquine.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeEquine.Dimension> =
    new AutoMovieArchetypeDrawSession(
      HORSE_PROFILE.archetype,
      AutoMovieArchetypeEquine.UNITS,
      seed,
      params,
      errors,
    );
  const breed: AutoMovieArchetypeEquine.Breed | undefined =
    params.breed === undefined
      ? undefined
      : draw.model("breed", params.breed, {
          warmblood: {},
          icelandic: {},
          walking: {},
          racking: {},
          foxTrotter: {},
          peruvian: {},
          pasoFino: {},
        }).name;
  const profile: AutoMovieArchetypeEquine.IProfile | undefined =
    breed === "icelandic"
      ? shapeEquineIcelandicProfile(HORSE_PROFILE)
      : breed === "warmblood" || params.breed === undefined
        ? HORSE_PROFILE
        : breed === undefined
          ? undefined
          : shapeEquineGaitedProfileArchetype(HORSE_PROFILE, breed);
  return equidEquineArchetype(profile, params, draw, errors);
}
