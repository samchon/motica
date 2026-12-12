import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createFoalArchetype } from "../internal/equine-animation-data/createFoalArchetype";
import { growthFoalArchetype } from "../internal/equine-animation-data/growthFoalArchetype";
import { profileFoalArchetype } from "../internal/equine-animation-data/profileFoalArchetype";
import { AutoMovieArchetypeEquine } from "./AutoMovieArchetypeEquine";

/**
 * Constructs the foal archetype from its recipe, with its types, growth and
 * profile.
 */
export namespace AutoMovieArchetypeFoal {
  /**
   * A foal from birth to weaning: the horse's body at a fraction of a mature
   * horse's height, its distal limbs relatively longer, its trunk relatively
   * shorter.
   *
   * The withers height follows the foal's age between two cited points,
   * linearly between them: about 60% of mature height at birth (Horse & Hound,
   * a secondary estimate) and 84% at six months (Lawrence 2003, as Kentucky
   * Equine Research reports it). The distal limb (cannon and pastern) is nearer
   * its mature length: 1 / 1.06 of it at weaning, since it grows only 5 to 7%
   * more from weaning to three years (Anderson and McIlwraith 2004, Equine Vet
   * J 36:563), and an authored, provisional 0.85 at birth. The proximal limb
   * bones grow with the height; the trunk is an authored, provisional 0.9 of
   * the height's share. Each bone's fraction of the withers height is the
   * horse's (`AutoMovieArchetypeHorse.LENGTHS`) scaled by its growth over the
   * height's, so the foal's limbs are longer and its trunk shorter for its
   * height than an adult's. It is a horse to every consumer (its archetype is
   * the horse's) and rides on the horse's gait table, scaled to its own height;
   * its model is named a foal. Weaning is taken at 183 days.
   *
   * @param params The age in days, the mature withers height in metres, the
   *   tack and the id; each is optional.
   * @param seed The seed that draws the horse's free dimensions other than the
   *   withers height, which the age fixes; absent, each takes the middle of its
   *   band.
   * @returns The foal or independent findings for its growth and tack.
   */
  export function create(
    params: AutoMovieArchetypeFoal.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeEquine.Affordance,
    AutoMovieArchetypeEquine.Dimension
  > {
    return createFoalArchetype(params, seed);
  }
  /** The producer's name. */
  export const ARCHETYPE: string = "foal";

  /** Weaning, days from birth: six months. */
  export const WEANING: number = 183;

  /**
   * The mature height at the withers a foal grows toward when none is given,
   * metres: Kubo et al. 1992's thoroughbreds.
   */
  export const MATURE: number = 1.62;

  /** The foal's age, its mature height, its tack and its scene id. */
  export interface IParams {
    /** Days from birth, 0 to `WEANING`; 0 when absent. */
    age?: number;

    /** The mature height at the withers, metres; `MATURE` when absent. */
    mature?: number;

    /** What the foal wears; `bare` when absent. */
    tack?: AutoMovieArchetypeEquine.Tack;

    /** The model's id. */
    id?: string;
  }

  /** Growth fractions of mature size at an age. */
  export interface IGrowth {
    /** The withers height's. */
    withers: number;

    /** The distal limb's, cannon and pastern. */
    distal: number;

    /** The trunk's. */
    trunk: number;
  }

  /**
   * The growth fractions at an age, linear between birth and weaning.
   *
   * @param age Days from birth, 0 to `WEANING`.
   * @returns The fractions.
   */
  export function growth(age: number): IGrowth {
    return growthFoalArchetype(age);
  }

  /**
   * A foal's profile at a height and growth: the horse's body with its bone
   * fractions scaled by each bone's growth over the height's.
   *
   * @param withers The foal's height at the withers, metres.
   * @param growth Its growth fractions.
   * @returns The profile.
   */
  export function profile(
    withers: number,
    growth: IGrowth,
  ): AutoMovieArchetypeEquine.IProfile {
    return profileFoalArchetype(withers, growth);
  }
}
