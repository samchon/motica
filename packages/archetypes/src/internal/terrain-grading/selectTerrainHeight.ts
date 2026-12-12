import type {
  IAutoMovieArchetypeError,
  IAutoMovieConstraintError,
  IAutoMovieEnvironmentModule,
  IAutoMovieHeightRule,
  IAutoMovieResult,
  IAutoMovieTerrainRecipe,
} from "@automovie/interface";

import type { ITerrainBase } from "./ITerrainBase";
import type { ITerrainGrades } from "./ITerrainGrades";
import { bakeTerrainHeight } from "./bakeTerrainHeight";

/**
 * Select the authoritative height and choose sufficient sampling density for
 * relief and local grades.
 *
 * @param context The terrain's world placement.
 * @param recipe The parcel's recipe.
 * @param tolerance The permitted vertical mesh error, metres.
 * @param base The ungraded relief.
 * @param grades The resolved grades.
 * @returns The base's analytic rule when no grade departs from it, else a
 *   baked height lattice.
 */
export function selectTerrainHeight(
  context: IAutoMovieEnvironmentModule.IContext,
  recipe: IAutoMovieTerrainRecipe,
  tolerance: number,
  base: ITerrainBase,
  grades: ITerrainGrades,
): IAutoMovieResult<IAutoMovieHeightRule, IAutoMovieArchetypeError | IAutoMovieConstraintError, null> {
  if (
    base.rule !== undefined &&
    (grades.featureSize === Infinity ||
      (base.rule.kind === "constant" && grades.commonLevel === base.rule.value))
  )
    return { success: true, value: base.rule };
  // The cell diagonal stays within the smallest hard apron or waypoint landing.
  const pitch: number = Math.min(base.pitch, grades.featureSize / Math.SQRT2);
  return bakeTerrainHeight(
    context.id,
    context.frame.translation,
    recipe.size,
    pitch,
    tolerance,
    grades.height,
    base.advice,
  );
}
