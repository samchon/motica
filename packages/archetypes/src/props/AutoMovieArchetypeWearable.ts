import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { IWornPropDrawParams } from "../internal/wearable-geometry/IWornPropDrawParams";
import { WORN_PROP_DRAW_BANDS } from "../internal/wearable-geometry/WORN_PROP_DRAW_BANDS";
import { WORN_PROP_DRAW_KINDS } from "../internal/wearable-geometry/WORN_PROP_DRAW_KINDS";
import { WORN_PROP_DRAW_STRAP } from "../internal/wearable-geometry/WORN_PROP_DRAW_STRAP";
import { WORN_PROP_DRAW_THIN } from "../internal/wearable-geometry/WORN_PROP_DRAW_THIN";
import { WORN_PROP_DRAW_UNITS } from "../internal/wearable-geometry/WORN_PROP_DRAW_UNITS";
import type { WornPropDrawAffordance } from "../internal/wearable-geometry/WornPropDrawAffordance";
import type { WornPropDrawDimension } from "../internal/wearable-geometry/WornPropDrawDimension";
import type { WornPropDrawKind } from "../internal/wearable-geometry/WornPropDrawKind";
import { createWearableArchetype } from "../internal/wearable-geometry/createWearableArchetype";
import { AutoMovieArchetypeCyclingHelmet } from "./AutoMovieArchetypeCyclingHelmet";
import { AutoMovieArchetypeHat } from "./AutoMovieArchetypeHat";
import { AutoMovieArchetypeSpectacles } from "./AutoMovieArchetypeSpectacles";
import { AutoMovieArchetypeWatch } from "./AutoMovieArchetypeWatch";

/** Replays saved watches, hats, spectacles and cycling helmets. */
export namespace AutoMovieArchetypeWearable {
  /**
   * Build the named wearable selected by a saved recipe.
   *
   * @param params Saved kind, optional scene ID and measurement overrides
   *   admitted by that shape. The default ID is `wearable`.
   * @param seed Numeric seed for omitted measurements. Omit it for the recorded
   *   band defaults.
   * @returns The admitted model or independent authored input findings.wearing sites. A watch also has a readable dial.

   */
  export function create(
    params: AutoMovieArchetypeWearable.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeWearable.Affordance,
    AutoMovieArchetypeWearable.Dimension
  > {
    return createWearableArchetype(params, seed);
  }

  /**
   * The kinds, each built by its own producer: `watch`, a wristwatch
   * (`AutoMovieArchetypeWatch`), `hat` (`AutoMovieArchetypeHat`), `spectacles`
   * (`AutoMovieArchetypeSpectacles`) and `helmet`, a cycling helmet
   * (`AutoMovieArchetypeCyclingHelmet`).
   */
  export type Kind = WornPropDrawKind;

  /** Accepted saved selectors in gallery order. */
  export const KINDS: typeof WORN_PROP_DRAW_KINDS = WORN_PROP_DRAW_KINDS;

  /**
   * Authored thickness of the watch strap, hat brim and spectacle frame, 0.004
   * metres.
   */
  export const THIN: typeof WORN_PROP_DRAW_THIN = WORN_PROP_DRAW_THIN;

  /** Authored width of the straight watch strap, 0.02 metres. */
  export const STRAP: typeof WORN_PROP_DRAW_STRAP = WORN_PROP_DRAW_STRAP;

  /**
   * The affordance ids across the four kinds; each kind's own producer states
   * its places:
   *
   * - `hold`: where a hand takes the item to put it on or take it off: a hat's
   *   brim or a helmet's side wall on its right, the spectacles' bridge at the
   *   front, or a watch's case side.
   * - `brace`: a helmet's left side wall, where the second hand takes it
   *   opposite the hold to put it on with both hands; only the helmet has it.
   * - `wear`: the socket that seats on the body: the crown's inside onto the
   *   head, facing down, for a hat or helmet; the bridge's back onto the nose
   *   for spectacles; the strap's inside onto the wrist for a watch.
   * - `face`: a watch's dial, facing up, which the wearer reads; only the watch
   *   has it.
   */
  export type Affordance = WornPropDrawAffordance;

  /**
   * Three geometric measures in metres and whole mass in kilograms. Width,
   * depth and height describe the selected model's physical shape.
   */
  export type Dimension = WornPropDrawDimension;

  /** Units shared by the four wearable measurement records. */
  export const UNITS: typeof WORN_PROP_DRAW_UNITS = WORN_PROP_DRAW_UNITS;

  /** Saved kind, optional scene ID and measurements admitted by that shape. */
  export type IParams = IWornPropDrawParams;

  /** Applicable width, depth, height and mass ranges for each saved shape. */
  export const BANDS: typeof WORN_PROP_DRAW_BANDS = WORN_PROP_DRAW_BANDS;

  /** Maps each saved selector to its narrow named authoring factory. */
  export const PRODUCERS = {
    watch: AutoMovieArchetypeWatch.create,
    hat: AutoMovieArchetypeHat.create,
    spectacles: AutoMovieArchetypeSpectacles.create,
    helmet: AutoMovieArchetypeCyclingHelmet.create,
  } as const satisfies Readonly<Record<Kind, unknown>>;
}
