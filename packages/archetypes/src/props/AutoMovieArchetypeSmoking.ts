import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { ISmokingPropDrawParams } from "../internal/handheld-accessories/ISmokingPropDrawParams";
import { SMOKING_PROP_DRAW_BANDS } from "../internal/handheld-accessories/SMOKING_PROP_DRAW_BANDS";
import { SMOKING_PROP_DRAW_KINDS } from "../internal/handheld-accessories/SMOKING_PROP_DRAW_KINDS";
import { SMOKING_PROP_DRAW_MODELS } from "../internal/handheld-accessories/SMOKING_PROP_DRAW_MODELS";
import { SMOKING_PROP_DRAW_UNITS } from "../internal/handheld-accessories/SMOKING_PROP_DRAW_UNITS";
import type { SmokingPropDrawAffordance } from "../internal/handheld-accessories/SmokingPropDrawAffordance";
import type { SmokingPropDrawDimension } from "../internal/handheld-accessories/SmokingPropDrawDimension";
import type { SmokingPropDrawFigures } from "../internal/handheld-accessories/SmokingPropDrawFigures";
import type { SmokingPropDrawKind } from "../internal/handheld-accessories/SmokingPropDrawKind";
import type { SmokingPropDrawModel } from "../internal/handheld-accessories/SmokingPropDrawModel";
import { createSmokingArchetype } from "../internal/handheld-accessories/createSmokingArchetype";
import { AutoMovieArchetypeCigarette } from "./AutoMovieArchetypeCigarette";
import { AutoMovieArchetypeLighter } from "./AutoMovieArchetypeLighter";

/** Public operations for Auto Movie Archetype Smoking. */
export namespace AutoMovieArchetypeSmoking {
  /**
   * Read a saved smoking prop recipe and call the producer for its kind.
   *
   * @param params The saved kind, fixed values, optional identifier and model
   *   when applicable.
   * @param seed The seed that draws the saved dimensions and model, or
   *   undefined for the original defaults.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeSmoking.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeSmoking.Affordance,
    AutoMovieArchetypeSmoking.Dimension
  > {
    return createSmokingArchetype(params, seed);
  }

  /**
   * The kinds: `cigarette` (`AutoMovieArchetypeCigarette`) and `lighter`, a
   * pocket lighter (`AutoMovieArchetypeLighter`).
   */
  export type Kind = SmokingPropDrawKind;

  /** The original kinds for the saved smoking prop recipe. */
  export const KINDS: typeof SMOKING_PROP_DRAW_KINDS = SMOKING_PROP_DRAW_KINDS;

  /**
   * The affordance ids across both kinds; see
   * `AutoMovieArchetypeCigarette.Affordance` and
   * `AutoMovieArchetypeLighter.Affordance` for their places:
   *
   * - `grip`: a cigarette's pinch just beyond its filter, or the hand round a
   *   lighter's body.
   * - `mouth`: a cigarette's filter end, which the lips take.
   * - `flame`: where the fire is: a cigarette's lit end, or the point above a
   *   lighter's top where its flame stands.
   * - `wheel`: a lighter's spark wheel, a knob the thumb rolls a quarter turn.
   * - `valve`: a lighter's gas lever, a button the thumb presses 3 mm.
   */
  export type Affordance = SmokingPropDrawAffordance;

  /** The original dimension for the saved smoking prop recipe. */
  export type Dimension = SmokingPropDrawDimension;

  /** The original units for the saved smoking prop recipe. */
  export const UNITS: typeof SMOKING_PROP_DRAW_UNITS = SMOKING_PROP_DRAW_UNITS;

  /** The original iparams for the saved smoking prop recipe. */
  export type IParams = ISmokingPropDrawParams;

  /** The original figures for the saved smoking prop recipe. */
  export type Figures = SmokingPropDrawFigures;

  /** The original model for the saved smoking prop recipe. */
  export type Model = SmokingPropDrawModel;

  /** The original models for the saved smoking prop recipe. */
  export const MODELS: typeof SMOKING_PROP_DRAW_MODELS = SMOKING_PROP_DRAW_MODELS;

  /** The original bands for the saved smoking prop recipe. */
  export const BANDS: typeof SMOKING_PROP_DRAW_BANDS = SMOKING_PROP_DRAW_BANDS;

  /** The named producer selected by each saved kind. */
  export const PRODUCERS = {
    cigarette: AutoMovieArchetypeCigarette.create,
    lighter: AutoMovieArchetypeLighter.create,
  } as const satisfies Readonly<Record<Kind, unknown>>;
}
