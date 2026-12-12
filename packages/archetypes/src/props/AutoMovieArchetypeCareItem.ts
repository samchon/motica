import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { GROOMING_PROP_DRAW_BANDS } from "../internal/handheld-accessories/GROOMING_PROP_DRAW_BANDS";
import { GROOMING_PROP_DRAW_BULLET } from "../internal/handheld-accessories/GROOMING_PROP_DRAW_BULLET";
import { GROOMING_PROP_DRAW_CARTRIDGE } from "../internal/handheld-accessories/GROOMING_PROP_DRAW_CARTRIDGE";
import { GROOMING_PROP_DRAW_KINDS } from "../internal/handheld-accessories/GROOMING_PROP_DRAW_KINDS";
import { GROOMING_PROP_DRAW_MODELS } from "../internal/handheld-accessories/GROOMING_PROP_DRAW_MODELS";
import { GROOMING_PROP_DRAW_TUBE_LENGTHS } from "../internal/handheld-accessories/GROOMING_PROP_DRAW_TUBE_LENGTHS";
import { GROOMING_PROP_DRAW_UNITS } from "../internal/handheld-accessories/GROOMING_PROP_DRAW_UNITS";
import type { GroomingPropDrawAffordance } from "../internal/handheld-accessories/GroomingPropDrawAffordance";
import type { GroomingPropDrawDimension } from "../internal/handheld-accessories/GroomingPropDrawDimension";
import type { GroomingPropDrawFigures } from "../internal/handheld-accessories/GroomingPropDrawFigures";
import type { GroomingPropDrawKind } from "../internal/handheld-accessories/GroomingPropDrawKind";
import type { GroomingPropDrawModel } from "../internal/handheld-accessories/GroomingPropDrawModel";
import type { IGroomingPropDrawParams } from "../internal/handheld-accessories/IGroomingPropDrawParams";
import { createCareItemArchetype } from "../internal/seeded-parameters/createCareItemArchetype";
import { AutoMovieArchetypeComb } from "./AutoMovieArchetypeComb";
import { AutoMovieArchetypeLipstick } from "./AutoMovieArchetypeLipstick";
import { AutoMovieArchetypeShavingRazor } from "./AutoMovieArchetypeShavingRazor";
import { AutoMovieArchetypeSqueezeTube } from "./AutoMovieArchetypeSqueezeTube";
import { AutoMovieArchetypeTissue } from "./AutoMovieArchetypeTissue";
import { AutoMovieArchetypeToothbrush } from "./AutoMovieArchetypeToothbrush";

/** Replays six saved personal-care recipes through their named producers. */
export namespace AutoMovieArchetypeCareItem {
  /**
   * Build the personal-care prop selected by a saved recipe.
   *
   * @param params A saved kind, optional scene ID and applicable fixed
   *   measurements. Only tube and razor recipes use the model field.
   * @param seed Numeric seed for omitted values and models. Without it the
   *   default tube is `alltub13_5` and the default razor is `edwinJagger`.
   * @returns The admitted model or independent authored input findings.The default scene ID is `careItem`.

   */
  export function create(
    params: AutoMovieArchetypeCareItem.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeCareItem.Affordance,
    AutoMovieArchetypeCareItem.Dimension
  > {
    return createCareItemArchetype(params, seed);
  }

  /* Compatibility tables and types for saved grooming prop recipes. */
  /**
   * The kinds, each built by its own producer: `tissue`
   * (`AutoMovieArchetypeTissue`), `comb` (`AutoMovieArchetypeComb`),
   * `toothbrush` (`AutoMovieArchetypeToothbrush`), `tube`, a squeeze tube
   * (`AutoMovieArchetypeSqueezeTube`), `razor`, a shaving razor
   * (`AutoMovieArchetypeShavingRazor`), and `lipstick`
   * (`AutoMovieArchetypeLipstick`).
   */
  export type Kind = GroomingPropDrawKind;

  /** The six accepted saved selectors in gallery order. */
  export const KINDS: typeof GROOMING_PROP_DRAW_KINDS = GROOMING_PROP_DRAW_KINDS;

  /** Estimated razor head size in metres, 0.04 across X and 0.015 along Z. */
  export const CARTRIDGE: typeof GROOMING_PROP_DRAW_CARTRIDGE =
    GROOMING_PROP_DRAW_CARTRIDGE;

  /** Exposed length of the lipstick bullet in metres, 0.015. */
  export const BULLET: typeof GROOMING_PROP_DRAW_BULLET = GROOMING_PROP_DRAW_BULLET;

  /**
   * The affordance ids across the six kinds; each kind's own producer documents
   * its places:
   *
   * - `grip`: where the hand holds the item: a precision pinch through a tissue's
   *   thickness or across a lipstick's case, a lateral grip along a comb's
   *   spine, a power grip at a toothbrush's or razor's handle middle, or round
   *   a tube's body.
   * - `face`: the working face: a tissue's wiping face up, a comb's teeth down, a
   *   toothbrush's bristles up, a razor's cartridge up, a lipstick bullet's tip
   *   along its axis, or a tube's nozzle along its axis.
   * - `cap`: a tube's cap, a control turned two turns to open; only the tube has
   *   it.
   */
  export type Affordance = GroomingPropDrawAffordance;

  /**
   * Length follows Z. Width and thickness use the selected prop's construction
   * frame. Lengths use metres and mass uses kilograms.
   */
  export type Dimension = GroomingPropDrawDimension;

  /** Units for the saved recipe's dimensions and model figures. */
  export const UNITS: typeof GROOMING_PROP_DRAW_UNITS = GROOMING_PROP_DRAW_UNITS;

  /**
   * Saved selector, optional scene ID, applicable finite measurements and tube
   * or razor model.
   */
  export type IParams = IGroomingPropDrawParams;

  /** Recorded tube diameter or correlated razor length and mass. */
  export type Figures = GroomingPropDrawFigures;

  /** Ten Alltub diameter IDs and the Edwin Jagger and Gillette Mach3 razor IDs. */
  export type Model = GroomingPropDrawModel;

  /**
   * Tube diameters and whole razor measurements, with the default record first
   * for each kind.
   */
  export const MODELS: typeof GROOMING_PROP_DRAW_MODELS = GROOMING_PROP_DRAW_MODELS;

  /** Allowed length bands in metres for each Alltub diameter. */
  export const TUBE_LENGTHS: typeof GROOMING_PROP_DRAW_TUBE_LENGTHS =
    GROOMING_PROP_DRAW_TUBE_LENGTHS;

  /**
   * Dimensions by saved kind. The selected tube diameter supplies its own
   * length band.
   */
  export const BANDS: typeof GROOMING_PROP_DRAW_BANDS = GROOMING_PROP_DRAW_BANDS;

  /**
   * Factory map from saved selectors to the corresponding narrow named
   * constructors.
   */
  export const PRODUCERS = {
    tissue: AutoMovieArchetypeTissue.create,
    comb: AutoMovieArchetypeComb.create,
    toothbrush: AutoMovieArchetypeToothbrush.create,
    tube: AutoMovieArchetypeSqueezeTube.create,
    razor: AutoMovieArchetypeShavingRazor.create,
    lipstick: AutoMovieArchetypeLipstick.create,
  } as const satisfies Readonly<Record<Kind, unknown>>;
}
