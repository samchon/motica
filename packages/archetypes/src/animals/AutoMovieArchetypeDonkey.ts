import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { DONKEY_ARCHETYPE } from "../internal/quadruped-anatomy/DONKEY_ARCHETYPE";
import { DONKEY_BANDS } from "../internal/quadruped-anatomy/DONKEY_BANDS";
import { DONKEY_GIRTH } from "../internal/quadruped-anatomy/DONKEY_GIRTH";
import { DONKEY_PROFILE } from "../internal/quadruped-anatomy/DONKEY_PROFILE";
import { createDonkeyArchetype } from "../internal/quadruped-anatomy/createDonkeyArchetype";
import type { AutoMovieArchetypeEquine } from "./AutoMovieArchetypeEquine";

/**
 * Constructs the donkey archetype from its recipe, with its constants and
 * profile.
 */
export namespace AutoMovieArchetypeDonkey {
  /**
   * A donkey with its tack: the horse's build
   * (`AutoMovieArchetypeEquine.equid`) at a donkey's size and proportions,
   * under a riding saddle, in a driving harness or under a pack saddle, with
   * the horse's contacts.
   *
   * Its height at the withers is drawn over the range of 200 weighed working
   * donkeys (López-Yáñez et al. 2025); its heart girth is that height in the
   * sample's mean proportion, the paper giving no relation between its
   * measures, and its mass follows the two by the equids' one law
   * (`AutoMovieArchetypeEquine.mass`). Its bones are the horse's fractions of
   * the height, each measured one scaled by the American Mammoth Jackstock's
   * surface measure against the Thoroughbred's, the one donkey breed Brooks et
   * al. 2010 measure in number, standing for the donkey. It rides the horse's
   * measured gaits scaled to its height
   * (`AutoMovieArchetypeQuadruped.SPECIES`). Its ears' length and width
   * transfer a separate male Halari reference through estimated height ratios.
   * The ear plates' thickness and diagonal neutral pose are authored coarse
   * geometry, not Veracruz measurements.
   *
   * @param params The tack and any dimension the author fixes.
   * @param seed Draws within each free dimension's band. Omit for midpoints.
   * @returns The donkey or independent findings for its dimensions and tack.
   */
  export function create(
    params: AutoMovieArchetypeEquine.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeEquine.Affordance,
    AutoMovieArchetypeEquine.Dimension
  > {
    return createDonkeyArchetype(params, seed);
  }
  /** The producer's name. */
  export const ARCHETYPE: string = DONKEY_ARCHETYPE;

  /**
   * A donkey's heart girth over its height at the withers: the Veracruz
   * sample's mean thoracic perimeter over its mean height, 121.2 over 112.62
   * cm.
   */
  export const GIRTH: number = DONKEY_GIRTH;

  /**
   * The band of each dimension a donkey draws: its height over the weighed
   * sample's range, and the horse's tack and tempo, which the rider's hand and
   * foot and the gait's spread set, not the donkey's size.
   */
  export const BANDS: Readonly<
    Partial<Record<AutoMovieArchetypeEquine.Free, IAutoMovieArchetypeBand>>
  > = DONKEY_BANDS;

  /**
   * The donkey's profile: its girth in the sample's proportion to its height,
   * and the jackstock's bone fractions.
   */
  export const PROFILE: AutoMovieArchetypeEquine.IProfile = DONKEY_PROFILE;
}
