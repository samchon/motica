import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { MULE_RECIPE_ARCHETYPE } from "../internal/quadruped-anatomy/MULE_RECIPE_ARCHETYPE";
import { MULE_RECIPE_BANDS } from "../internal/quadruped-anatomy/MULE_RECIPE_BANDS";
import { MULE_RECIPE_MEASURES } from "../internal/quadruped-anatomy/MULE_RECIPE_MEASURES";
import { createMuleArchetype } from "../internal/quadruped-anatomy/createMuleArchetype";
import { profileMuleRecipe } from "../internal/quadruped-anatomy/profileMuleRecipe";
import { AutoMovieArchetypeEquine } from "./AutoMovieArchetypeEquine";

/** Public operations for Auto Movie Archetype Mule. */
export namespace AutoMovieArchetypeMule {
  /**
   * A mule with its tack: the horse's build (`AutoMovieArchetypeEquine.equid`)
   * at a mule's size, under a riding saddle, in a driving harness or under a
   * pack saddle, with the horse's contacts.
   *
   * The mule is given or drawn whole by sex
   * (`AutoMovieArchetypeDrawSession.model`, its figures `MEASURES`): the mean
   * female or male of 94 weighed working mules (Velásquez Mosquera et al.
   * 2020), its height at the withers, heart girth and weighed mass all that
   * sex's, so a mule is one sex's body, never a blend. Its bones are the
   * horse's fractions of the height, an estimate: no study measures a mule's
   * segments. It rides the horse's measured gaits scaled to its height
   * (`AutoMovieArchetypeQuadruped.SPECIES`). The added ear plates transfer a
   * separate same-sex Araucan donor's paired means of ear length, breadth and
   * height. Their thickness and diagonal neutral pose are authored rectangular
   * proxies, not anatomy.
   *
   * @param params The sex, the tack and any dimension the author fixes.
   * @param seed The seed that draws the sex and every dimension left free
   *   inside its band; absent, the female, and each dimension the middle of its
   *   band.
   * @returns The mule or independent findings for its sex, dimensions and tack.
   */
  export function create(
    params: AutoMovieArchetypeMule.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeEquine.Affordance,
    AutoMovieArchetypeEquine.Dimension
  > {
    return createMuleArchetype(params, seed);
  }

  /** The producer's name. */
  export const ARCHETYPE: string = MULE_RECIPE_ARCHETYPE;

  /** The mule's sex, which selects its read body figures. */
  export type Sex = "female" | "male";

  /**
   * Each sex's read figures, the default first: Velásquez Mosquera, Corrales
   * Alvarez and Bespalhok Jacometo 2020, Acta Sci Anim Sci 42:e46379, p. 3,
   * Table 1, means of 55 females and 39 males, each weighed: height at the
   * withers 130.40 and 135.28 cm, thoracic perimeter 147.85 and 152.58 cm, body
   * weight 275.36 and 298.88 kg
   * (https://www.redalyc.org/journal/3031/303162575011/303162575011.pdf).
   */
  export const MEASURES: Readonly<
    Record<
      Sex,
      Readonly<Partial<Record<AutoMovieArchetypeEquine.Dimension, number>>>
    >
  > = MULE_RECIPE_MEASURES;

  /**
   * The parameters: the sex, the tack, and any free dimension fixed to a value
   * inside its band.
   */
  export interface IParams extends AutoMovieArchetypeEquine.IParams {
    /** The sex; drawn from the seed when absent. */
    sex?: Sex;
  }

  /**
   * The band of each dimension a mule draws: the horse's tack and tempo, which
   * the rider's hand and foot and the gait's spread set, not the mule's size;
   * its height is its sex's (`MEASURES`).
   */
  export const BANDS: Readonly<
    Partial<Record<AutoMovieArchetypeEquine.Free, IAutoMovieArchetypeBand>>
  > = MULE_RECIPE_BANDS;

  /**
   * A mule sex's profile: unchanged read body/mass and explicitly transferred
   * ear plates.
   *
   * @param figures The sex's read figures (`MEASURES`).
   * @param sex The ear donor's sex; female when absent.
   * @returns The profile.
   */
  export function profile(
    figures: Readonly<
      Partial<Record<AutoMovieArchetypeEquine.Dimension, number>>
    >,
    sex: Sex | undefined = undefined,
  ): AutoMovieArchetypeEquine.IProfile {
    return profileMuleRecipe(figures, sex);
  }
}
