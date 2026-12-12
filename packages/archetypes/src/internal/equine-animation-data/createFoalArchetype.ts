import { AutoMovieArchetypeEquine } from "../../animals/AutoMovieArchetypeEquine";
import { AutoMovieArchetypeFoal } from "../../animals/AutoMovieArchetypeFoal";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import { equidEquineArchetype } from "../equine-equipment/equidEquineArchetype";
import { HORSE_PROFILE } from "../quadruped-anatomy/HORSE_PROFILE";
import { growthFoalArchetype } from "./growthFoalArchetype";
import { profileFoalArchetype } from "./profileFoalArchetype";

/**
 * A foal from birth to weaning: the horse's body at a fraction of a mature
 * horse's height, its distal limbs relatively longer, its trunk relatively
 * shorter.
 */
export function createFoalArchetype(
  params: AutoMovieArchetypeFoal.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeEquine.Affordance,
  AutoMovieArchetypeEquine.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const age: number = params.age ?? 0;
  if (age < 0 || age > AutoMovieArchetypeFoal.WEANING)
    errors.push(createArchetypeError({
      kind: "parameter",
      archetype: AutoMovieArchetypeFoal.ARCHETYPE,
      axis: "age",
      value: age,
      feasible: {
        kind: "range",
        minimum: 0,
        maximum: AutoMovieArchetypeFoal.WEANING,
        unit: "days",
      },
      reason: `a foal's age is measured from birth to weaning at ${AutoMovieArchetypeFoal.WEANING} days`,
      fix: "Give an age in days from 0 to weaning.",
    }));
  const mature: number = params.mature ?? AutoMovieArchetypeFoal.MATURE;
  if (mature <= 0)
    errors.push(createArchetypeError({
      kind: "parameter",
      archetype: AutoMovieArchetypeFoal.ARCHETYPE,
      axis: "mature",
      value: mature,
      feasible: { kind: "range", minimum: 0, maximum: null, unit: "m", open: "minimum" },
      reason: "mature withers height must be positive",
      fix: "supply a positive adult withers height in metres",
    }));
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeEquine.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeEquine.Dimension>(
      HORSE_PROFILE.archetype,
      AutoMovieArchetypeEquine.UNITS,
      seed,
      {},
      errors,
    );
  const growth: AutoMovieArchetypeFoal.IGrowth | undefined =
    errors.length === 0 ? growthFoalArchetype(age) : undefined;
  const withers: number | undefined =
    growth === undefined ? undefined : draw.derive("withersHeight", mature * growth.withers);
  return equidEquineArchetype(
    withers === undefined || growth === undefined ? undefined : profileFoalArchetype(withers, growth),
    { tack: params.tack ?? "bare", id: params.id },
    draw,
    errors,
  );
}
