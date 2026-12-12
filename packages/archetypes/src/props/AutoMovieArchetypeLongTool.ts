import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { ILongImplementDrawParams } from "../internal/hand-tool-geometry/ILongImplementDrawParams";
import { LONG_IMPLEMENT_DRAW_BANDS } from "../internal/hand-tool-geometry/LONG_IMPLEMENT_DRAW_BANDS";
import { LONG_IMPLEMENT_DRAW_BLADE_WIDTH } from "../internal/hand-tool-geometry/LONG_IMPLEMENT_DRAW_BLADE_WIDTH";
import { LONG_IMPLEMENT_DRAW_D_GRIP } from "../internal/hand-tool-geometry/LONG_IMPLEMENT_DRAW_D_GRIP";
import { LONG_IMPLEMENT_DRAW_HEAD_WIDTH } from "../internal/hand-tool-geometry/LONG_IMPLEMENT_DRAW_HEAD_WIDTH";
import { LONG_IMPLEMENT_DRAW_KINDS } from "../internal/hand-tool-geometry/LONG_IMPLEMENT_DRAW_KINDS";
import { LONG_IMPLEMENT_DRAW_MODELS } from "../internal/hand-tool-geometry/LONG_IMPLEMENT_DRAW_MODELS";
import { LONG_IMPLEMENT_DRAW_ROD_GRIP } from "../internal/hand-tool-geometry/LONG_IMPLEMENT_DRAW_ROD_GRIP";
import { LONG_IMPLEMENT_DRAW_UNITS } from "../internal/hand-tool-geometry/LONG_IMPLEMENT_DRAW_UNITS";
import type { LongImplementDrawAffordance } from "../internal/hand-tool-geometry/LongImplementDrawAffordance";
import type { LongImplementDrawDimension } from "../internal/hand-tool-geometry/LongImplementDrawDimension";
import type { LongImplementDrawFigures } from "../internal/hand-tool-geometry/LongImplementDrawFigures";
import type { LongImplementDrawKind } from "../internal/hand-tool-geometry/LongImplementDrawKind";
import type { LongImplementDrawModel } from "../internal/hand-tool-geometry/LongImplementDrawModel";
import { createLongToolArchetype } from "../internal/hand-tool-geometry/createLongToolArchetype";
import { AutoMovieArchetypeBroom } from "./AutoMovieArchetypeBroom";
import { AutoMovieArchetypeFishingRod } from "./AutoMovieArchetypeFishingRod";
import { AutoMovieArchetypeForestAxe } from "./AutoMovieArchetypeForestAxe";
import { AutoMovieArchetypeMop } from "./AutoMovieArchetypeMop";
import { AutoMovieArchetypeShovel } from "./AutoMovieArchetypeShovel";
import { AutoMovieArchetypeStageAtlatl } from "./AutoMovieArchetypeStageAtlatl";
import { AutoMovieArchetypeStageSling } from "./AutoMovieArchetypeStageSling";
import { AutoMovieArchetypeStageSpongeRammer } from "./AutoMovieArchetypeStageSpongeRammer";
import { AutoMovieArchetypeStageTrailHandspike } from "./AutoMovieArchetypeStageTrailHandspike";
import { AutoMovieArchetypeStageWorm } from "./AutoMovieArchetypeStageWorm";

/** Constructs the long tool archetype from its recipe. */
export namespace AutoMovieArchetypeLongTool {
  /**
   * Read a saved long implement recipe and call the producer for its kind.
   *
   * @param params The saved kind, fixed values, optional identifier and model
   *   when applicable.
   * @param seed The seed that draws the saved dimensions and model, or
   *   undefined for the original defaults.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeLongTool.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeLongTool.Affordance,
    AutoMovieArchetypeLongTool.Dimension
  > {
    return createLongToolArchetype(params, seed);
  }

  /* Compatibility tables and types for saved long implement recipes. */
  /**
   * The kinds, each built by its own producer: `broom`
   * (`AutoMovieArchetypeBroom`), `mop` (`AutoMovieArchetypeMop`), `shovel`
   * (`AutoMovieArchetypeShovel`), `forestAxe` (`AutoMovieArchetypeForestAxe`),
   * `fishingRod` (`AutoMovieArchetypeFishingRod`), a field gun's
   * `spongeRammer`, `worm` and `trailHandspike`
   * (`AutoMovieArchetypeStageSpongeRammer`, `AutoMovieArchetypeStageWorm`,
   * `AutoMovieArchetypeStageTrailHandspike`), and the throwers `sling`
   * (`AutoMovieArchetypeStageSling`) and `atlatl`
   * (`AutoMovieArchetypeStageAtlatl`).
   */
  export type Kind = LongImplementDrawKind;

  /** The original kinds for the saved long implement recipe. */
  export const KINDS: typeof LONG_IMPLEMENT_DRAW_KINDS = LONG_IMPLEMENT_DRAW_KINDS;

  /** The original rod_grip for the saved long implement recipe. */
  export const ROD_GRIP: typeof LONG_IMPLEMENT_DRAW_ROD_GRIP =
    LONG_IMPLEMENT_DRAW_ROD_GRIP;

  /** The original head_width for the saved long implement recipe. */
  export const HEAD_WIDTH: typeof LONG_IMPLEMENT_DRAW_HEAD_WIDTH =
    LONG_IMPLEMENT_DRAW_HEAD_WIDTH;

  /** The original blade_width for the saved long implement recipe. */
  export const BLADE_WIDTH: typeof LONG_IMPLEMENT_DRAW_BLADE_WIDTH =
    LONG_IMPLEMENT_DRAW_BLADE_WIDTH;

  /** The original d_grip for the saved long implement recipe. */
  export const D_GRIP: typeof LONG_IMPLEMENT_DRAW_D_GRIP =
    LONG_IMPLEMENT_DRAW_D_GRIP;

  /**
   * The affordance ids across the long tools; each kind builds the subset its
   * own producer lists and places:
   *
   * - `shaft`: the shaft or staff, a bar both hands hold at places along it.
   * - `grip`: a single hand's hold: a shovel's D grip, a fishing rod's butt, a
   *   sling's finger loop or an atlatl's handle.
   * - `upperGrip`, `lowerGrip`: a mop's two hand places on its shaft.
   * - `face`: the working end: a broom's, mop's or shovel's face down onto the
   *   ground, an axe's edge toward `+Z`, a rammer head's or handspike's lower
   *   end, or a worm's point.
   * - `tip`: a fishing rod's end, or a sponge and rammer's sponge end.
   * - `rammer`, `sponge`: a sponge and rammer's two heads by name, the same
   *   places as its `face` and `tip`.
   * - `release`: a sling's release knot, let go to throw.
   * - `pouch`: a sling's pouch, where the stone sits.
   * - `spur`: an atlatl's hook, whose groove takes the dart's butt.
   */
  export type Affordance = LongImplementDrawAffordance;

  /** The original dimension for the saved long implement recipe. */
  export type Dimension = LongImplementDrawDimension;

  /** The original units for the saved long implement recipe. */
  export const UNITS: typeof LONG_IMPLEMENT_DRAW_UNITS = LONG_IMPLEMENT_DRAW_UNITS;

  /** The original iparams for the saved long implement recipe. */
  export type IParams = ILongImplementDrawParams;

  /** The original figures for the saved long implement recipe. */
  export type Figures = LongImplementDrawFigures;

  /** The original model for the saved long implement recipe. */
  export type Model = LongImplementDrawModel;

  /** The original models for the saved long implement recipe. */
  export const MODELS: typeof LONG_IMPLEMENT_DRAW_MODELS =
    LONG_IMPLEMENT_DRAW_MODELS;

  /** The original bands for the saved long implement recipe. */
  export const BANDS: typeof LONG_IMPLEMENT_DRAW_BANDS = LONG_IMPLEMENT_DRAW_BANDS;

  /** The named producer selected by each saved kind. */
  export const PRODUCERS = {
    broom: AutoMovieArchetypeBroom.create,
    mop: AutoMovieArchetypeMop.create,
    shovel: AutoMovieArchetypeShovel.create,
    forestAxe: AutoMovieArchetypeForestAxe.create,
    fishingRod: AutoMovieArchetypeFishingRod.create,
    spongeRammer: AutoMovieArchetypeStageSpongeRammer.create,
    worm: AutoMovieArchetypeStageWorm.create,
    trailHandspike: AutoMovieArchetypeStageTrailHandspike.create,
    sling: AutoMovieArchetypeStageSling.create,
    atlatl: AutoMovieArchetypeStageAtlatl.create,
  } as const satisfies Readonly<Record<Kind, unknown>>;
}
