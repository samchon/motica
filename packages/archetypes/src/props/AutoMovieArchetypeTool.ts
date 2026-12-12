import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { HAND_TOOL_DRAW_BANDS } from "../internal/hand-tool-geometry/HAND_TOOL_DRAW_BANDS";
import { HAND_TOOL_DRAW_BLADE_DEPTH } from "../internal/hand-tool-geometry/HAND_TOOL_DRAW_BLADE_DEPTH";
import { HAND_TOOL_DRAW_BOWL } from "../internal/hand-tool-geometry/HAND_TOOL_DRAW_BOWL";
import { HAND_TOOL_DRAW_GRIP } from "../internal/hand-tool-geometry/HAND_TOOL_DRAW_GRIP";
import { HAND_TOOL_DRAW_KINDS } from "../internal/hand-tool-geometry/HAND_TOOL_DRAW_KINDS";
import { HAND_TOOL_DRAW_KNIFE_THICKNESS } from "../internal/hand-tool-geometry/HAND_TOOL_DRAW_KNIFE_THICKNESS";
import { HAND_TOOL_DRAW_MODELS } from "../internal/hand-tool-geometry/HAND_TOOL_DRAW_MODELS";
import { HAND_TOOL_DRAW_TINES } from "../internal/hand-tool-geometry/HAND_TOOL_DRAW_TINES";
import { HAND_TOOL_DRAW_UNITS } from "../internal/hand-tool-geometry/HAND_TOOL_DRAW_UNITS";
import type { HandToolDrawAffordance } from "../internal/hand-tool-geometry/HandToolDrawAffordance";
import type { HandToolDrawDimension } from "../internal/hand-tool-geometry/HandToolDrawDimension";
import type { HandToolDrawFigures } from "../internal/hand-tool-geometry/HandToolDrawFigures";
import type { HandToolDrawKind } from "../internal/hand-tool-geometry/HandToolDrawKind";
import type { HandToolDrawModel } from "../internal/hand-tool-geometry/HandToolDrawModel";
import type { IHandToolDrawParams } from "../internal/hand-tool-geometry/IHandToolDrawParams";
import { createToolArchetype } from "../internal/hand-tool-geometry/createToolArchetype";
import { AutoMovieArchetypeFork } from "./AutoMovieArchetypeFork";
import { AutoMovieArchetypeHammer } from "./AutoMovieArchetypeHammer";
import { AutoMovieArchetypeHandSaw } from "./AutoMovieArchetypeHandSaw";
import { AutoMovieArchetypeLadle } from "./AutoMovieArchetypeLadle";
import { AutoMovieArchetypeScrewdriver } from "./AutoMovieArchetypeScrewdriver";
import { AutoMovieArchetypeSpoon } from "./AutoMovieArchetypeSpoon";
import { AutoMovieArchetypeStagePrimingWire } from "./AutoMovieArchetypeStagePrimingWire";
import { AutoMovieArchetypeTableKnife } from "./AutoMovieArchetypeTableKnife";

/** Constructs the tool archetype from its recipe. */
export namespace AutoMovieArchetypeTool {
  /**
   * Read a saved tool recipe and call the producer for its kind.
   *
   * @param params The saved kind, fixed values, optional identifier and model
   *   when applicable.
   * @param seed The seed that draws the saved dimensions and model, or
   *   undefined for the original defaults.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeTool.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeTool.Affordance,
    AutoMovieArchetypeTool.Dimension
  > {
    return createToolArchetype(params, seed);
  }

  /* Compatibility tables and types for saved tool recipes. */
  /**
   * The kinds, each built by its own producer: `hammer`
   * (`AutoMovieArchetypeHammer`), `saw`, a hand saw
   * (`AutoMovieArchetypeHandSaw`), `screwdriver`
   * (`AutoMovieArchetypeScrewdriver`), `spoon` (`AutoMovieArchetypeSpoon`),
   * `fork` (`AutoMovieArchetypeFork`), `ladle` (`AutoMovieArchetypeLadle`),
   * `knife`, a table knife (`AutoMovieArchetypeTableKnife`), and `primingWire`,
   * a gun crew's priming wire (`AutoMovieArchetypeStagePrimingWire`).
   */
  export type Kind = HandToolDrawKind;

  /** The original kinds for the saved tool recipe. */
  export const KINDS: typeof HAND_TOOL_DRAW_KINDS = HAND_TOOL_DRAW_KINDS;

  /** The original knife_thickness for the saved tool recipe. */
  export const KNIFE_THICKNESS: typeof HAND_TOOL_DRAW_KNIFE_THICKNESS =
    HAND_TOOL_DRAW_KNIFE_THICKNESS;

  /** The original tines for the saved tool recipe. */
  export const TINES: typeof HAND_TOOL_DRAW_TINES = HAND_TOOL_DRAW_TINES;

  /** The original blade_depth for the saved tool recipe. */
  export const BLADE_DEPTH: typeof HAND_TOOL_DRAW_BLADE_DEPTH =
    HAND_TOOL_DRAW_BLADE_DEPTH;

  /** The original grip for the saved tool recipe. */
  export const GRIP: typeof HAND_TOOL_DRAW_GRIP = HAND_TOOL_DRAW_GRIP;

  /** The original bowl for the saved tool recipe. */
  export const BOWL: typeof HAND_TOOL_DRAW_BOWL = HAND_TOOL_DRAW_BOWL;

  /**
   * The affordance ids every kind builds; each kind's own producer states its
   * places:
   *
   * - `grip`: where the hand holds the tool: a power grip near a hammer's butt,
   *   across a saw's heel or round a screwdriver's handle, or a precision grip
   *   on a spoon's, fork's, ladle's or knife's handle.
   * - `face`: the working face: a hammer's head, a saw's teeth, a knife's edge, a
   *   spoon's or ladle's bowl, or the tip of a screwdriver's shank or a fork's
   *   tines.
   */
  export type Affordance = HandToolDrawAffordance;

  /** The original dimension for the saved tool recipe. */
  export type Dimension = HandToolDrawDimension;

  /** The original units for the saved tool recipe. */
  export const UNITS: typeof HAND_TOOL_DRAW_UNITS = HAND_TOOL_DRAW_UNITS;

  /** The original iparams for the saved tool recipe. */
  export type IParams = IHandToolDrawParams;

  /** The original figures for the saved tool recipe. */
  export type Figures = HandToolDrawFigures;

  /** The original model for the saved tool recipe. */
  export type Model = HandToolDrawModel;

  /** The original models for the saved tool recipe. */
  export const MODELS: typeof HAND_TOOL_DRAW_MODELS = HAND_TOOL_DRAW_MODELS;

  /** The original bands for the saved tool recipe. */
  export const BANDS: typeof HAND_TOOL_DRAW_BANDS = HAND_TOOL_DRAW_BANDS;

  /** The named producer selected by each saved kind. */
  export const PRODUCERS = {
    hammer: AutoMovieArchetypeHammer.create,
    saw: AutoMovieArchetypeHandSaw.create,
    screwdriver: AutoMovieArchetypeScrewdriver.create,
    spoon: AutoMovieArchetypeSpoon.create,
    fork: AutoMovieArchetypeFork.create,
    ladle: AutoMovieArchetypeLadle.create,
    knife: AutoMovieArchetypeTableKnife.create,
    primingWire: AutoMovieArchetypeStagePrimingWire.create,
  } as const satisfies Readonly<Record<Kind, unknown>>;
}
