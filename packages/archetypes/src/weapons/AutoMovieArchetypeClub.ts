import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createClubArchetype } from "../internal/seeded-parameters/createClubArchetype";
import { CLUB_BUILD_BANDS } from "../internal/stage-prop-geometry/CLUB_BUILD_BANDS";
import { CLUB_BUILD_BARREL } from "../internal/stage-prop-geometry/CLUB_BUILD_BARREL";
import { CLUB_BUILD_HANDS } from "../internal/stage-prop-geometry/CLUB_BUILD_HANDS";
import { CLUB_BUILD_KNOB } from "../internal/stage-prop-geometry/CLUB_BUILD_KNOB";
import { CLUB_BUILD_KNOB_LENGTH } from "../internal/stage-prop-geometry/CLUB_BUILD_KNOB_LENGTH";
import { CLUB_BUILD_MODELS } from "../internal/stage-prop-geometry/CLUB_BUILD_MODELS";
import { CLUB_BUILD_SWEET } from "../internal/stage-prop-geometry/CLUB_BUILD_SWEET";
import { CLUB_BUILD_UNITS } from "../internal/stage-prop-geometry/CLUB_BUILD_UNITS";
import { AutoMovieArchetypeBaseballBat } from "../sport/AutoMovieArchetypeBaseballBat";
import { AutoMovieArchetypePracticeBaton } from "./AutoMovieArchetypePracticeBaton";

/** Constructs the club archetype from its recipe. */
export namespace AutoMovieArchetypeClub {
  /**
   * Reads a saved club recipe using its canonical producer.
   *
   * @param params The saved kind, optional identifier and any dimensions or
   *   choices the author supplied.
   * @param seed The seed used by the selected producer.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeClub.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeClub.Affordance,
    AutoMovieArchetypeClub.Dimension
  > {
    return createClubArchetype(params, seed);
  }

  /**
   * The kinds of club: a maple baseball `bat` (`AutoMovieArchetypeBaseballBat`)
   * and a practice `baton` (`AutoMovieArchetypePracticeBaton`).
   */
  export type Kind = "bat" | "baton";

  /** Every kind, for a caller that reads one at run time. */
  export const KINDS: readonly Kind[] = ["bat", "baton"];

  /**
   * A bat's barrel length, metres: about 10 in (Nathan, Smith and Russell 2026,
   * Introduction).
   */
  export const BARREL: typeof CLUB_BUILD_BARREL = CLUB_BUILD_BARREL;

  /**
   * The striking place from the tip, metres: a bat's sweet spot, 5 to 6 in from
   * the barrel's tip (Nathan, Smith and Russell 2026, Introduction).
   */
  export const SWEET: typeof CLUB_BUILD_SWEET = CLUB_BUILD_SWEET;

  /**
   * A bat's knob diameter, metres: about 2.0 in, read off the profile plotted
   * in Nathan, Smith and Russell 2026, Figure 2, not a stated number.
   */
  export const KNOB: typeof CLUB_BUILD_KNOB = CLUB_BUILD_KNOB;

  /**
   * A bat's knob length along the bat, metres. An estimate, not read at a
   * source.
   */
  export const KNOB_LENGTH: typeof CLUB_BUILD_KNOB_LENGTH =
    CLUB_BUILD_KNOB_LENGTH;

  /**
   * The run of a bat's handle two hands take, one above the other, metres. An
   * estimate, not read at a source; a handle shorter than this above the knob
   * is held over all of it.
   */
  export const HANDS: typeof CLUB_BUILD_HANDS = CLUB_BUILD_HANDS;

  /**
   * The affordance ids:
   *
   * - `grip`: where the hands hold the club, taken from the `-Z` side: both hands
   *   on a bat's slender handle, over a run that starts at the top of the knob
   *   and is `HANDS` long or, on a shorter handle, ends where the first taper
   *   step begins, so the whole run has the handle's diameter; one hand near a
   *   baton's butt.
   * - `primaryGrip`, `supportGrip`: the separate halves of the baseball grip,
   *   nearest the barrel and knob respectively.
   * - `strike`: the place on the `+Z` side that meets what is hit, at a bat's
   *   sweet spot.
   */
  export type Affordance = "grip" | "primaryGrip" | "supportGrip" | "strike";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `length`: from the knob or butt to the tip.
   * - `diameter`: the barrel's, or a baton's, thickness.
   * - `handleDiameter`: a bat's handle.
   * - `mass`: kilograms.
   */
  export type Dimension = "length" | "diameter" | "handleDiameter" | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: typeof CLUB_BUILD_UNITS = CLUB_BUILD_UNITS;

  /**
   * The read model names each kind selects from in `MODELS`, `never` for a kind
   * without read models.
   */
  export interface IKindModels {
    /** The four maple bats S154, S155, T153 and T156. */
    bat: "s154" | "s155" | "t153" | "t156";

    /** The Monadnock MP24 and MP26 batons. */
    baton: "mp24" | "mp26";
  }

  /**
   * The read models: the four maple bats S154, S155, T153 and T156, and the
   * Monadnock MP24 and MP26 batons.
   */
  export type Model = IKindModels[Kind];

  /**
   * Each kind's models whole, the default first: the bats' length and weight in
   * Nathan, Smith and Russell, Studies of the Torpedo Bat, ISEA 2026, Table 1
   * (https://baseball.physics.illinois.edu/ISEA2026-Torpedo-v7.pdf), and the
   * batons' lengths (https://www.defense-technology.com/?p=2138).
   */
  export const MODELS: Readonly<{
    [K in Kind]: Readonly<
      Record<
        IKindModels[K],
        Readonly<Partial<Record<AutoMovieArchetypeClub.Dimension, number>>>
      >
    >;
  }> = CLUB_BUILD_MODELS;

  /**
   * The parameters: the kind, the model, and any free dimension fixed to a
   * value inside its band.
   */
  export type IParams = {
    [K in Kind]: IKindParams<K>;
  }[Kind];

  /** One kind's parameters, offering only the models that kind reads. */
  export interface IKindParams<K extends Kind> extends Partial<
    Record<Dimension, number>
  > {
    /** Which club. */
    kind: K;

    /** Which of the kind's read models; picked from the seed when absent. */
    model?: IKindModels[K];

    /** The model's id, unique in a scene; `club` when absent. */
    id?: string;
  }

  /** The band of each free dimension a kind's model leaves, by kind. */
  export const BANDS: typeof CLUB_BUILD_BANDS = CLUB_BUILD_BANDS;

  /** Each saved selector's named producer. */
  export interface IProducers {
    /** The named producer for the saved `bat` selector. */
    bat: typeof AutoMovieArchetypeBaseballBat.create;

    /** The named producer for the saved `baton` selector. */
    baton: typeof AutoMovieArchetypePracticeBaton.create;
  }

  /** The canonical producer for each saved kind. */
  export const PRODUCERS: Readonly<IProducers> = {
    bat: AutoMovieArchetypeBaseballBat.create,
    baton: AutoMovieArchetypePracticeBaton.create,
  };
}
