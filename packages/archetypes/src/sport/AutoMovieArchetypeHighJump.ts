import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeBand } from "../core/AutoMovieArchetypeBand";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { HIGH_JUMP_BAR_SOURCE } from "../internal/track-apparatus/HIGH_JUMP_BAR_SOURCE";
import { HIGH_JUMP_BOX_SOURCE } from "../internal/track-apparatus/HIGH_JUMP_BOX_SOURCE";
import { HIGH_JUMP_RULES_SOURCE } from "../internal/track-apparatus/HIGH_JUMP_RULES_SOURCE";
import { HIGH_JUMP_WA_SOURCE } from "../internal/track-apparatus/HIGH_JUMP_WA_SOURCE";
import { createHighJumpArchetype } from "../internal/track-apparatus/createHighJumpArchetype";

/** Constructs the high jump archetype from its recipe. */
export namespace AutoMovieArchetypeHighJump {
  /**
   * The kinds:
   *
   * - `highJump`: a high jump's uprights and crossbar.
   * - `poleVault`: a pole vault's standards, crossbar and planting box.
   */
  export type Kind = "highJump" | "poleVault";

  /**
   * The affordance ids:
   *
   * - `bar`: the crossbar's axis, a bar along `+X` facing up.
   * - `box`: a pole vault's planting box, the socket at the stop board's foot.
   */
  export type Affordance = "bar" | "box";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `height`: the crossbar's top above the floor, the height jumped.
   * - `length`: the crossbar's.
   * - `diameter`: the crossbar's.
   * - `span`: between the uprights' axes, or a pole vault's pegs.
   * - `setback`: a pole vault's standards beyond the zero line.
   * - `boxLength`, `boxFloor`, `boxDepth`: a pole vault box's length at runway
   *   level, its floor's length along its slope and the stop board's foot below
   *   the runway.
   * - `boxWidth`, `boxEnd`: the box's width at its front and at the stop board's
   *   foot.
   * - `mass`: the apparatus, kilograms.
   */
  export type Dimension =
    | "height"
    | "length"
    | "diameter"
    | "span"
    | "setback"
    | "boxLength"
    | "boxFloor"
    | "boxDepth"
    | "boxWidth"
    | "boxEnd"
    | "mass";

  /**
   * The parameters: the kind, and any free dimension fixed to a value inside
   * its band.
   */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Which apparatus; `highJump` when absent. */
    kind?: Kind;

    /** The model's id, unique in a scene; `highJump` when absent. */
    id?: string;
  }

  /**
   * A vertical jump's apparatus: the high jump's two uprights and crossbar, or
   * the pole vault's standards, crossbar and planting box.
   *
   * The jumper approaches along `+Z`. A high jump's uprights stand either side
   * of the origin along `X` with the crossbar across them. A pole vault's box
   * is sunk in the runway ahead of the origin: its stop board's top edge, the
   * zero line, lies on `X` at the origin, the box reaching back 1.08 m along
   * `-Z` at runway level and its floor sloping down to the stop board's foot
   * 0.20 m below; its standards stand the drawn setback beyond the zero line,
   * each holding the crossbar's end on a horizontal arm.
   *
   * `bar` is the crossbar's axis, a bar along `+X` facing up: its height is the
   * one a jump reads and its length the bar's. A pole vault also declares
   * `box`, the socket at the stop board's foot where the pole's tip plants,
   * `+Y` up out of the box. The landing area is its own archetype
   * (`AutoMovieArchetypeLandingMat`), placed beyond the bar on `+Z`.
   *
   * @param params The kind, `highJump` when absent, and any dimension the
   *   author fixes; `height` is the bar's.
   * @param seed Draws within each free dimension's band. Omit for midpoints.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeHighJump.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeHighJump.Affordance,
    AutoMovieArchetypeHighJump.Dimension
  > {
    return createHighJumpArchetype(params, seed);
  }

  /** Every kind, for a caller that reads one at run time. */
  export const KINDS: readonly Kind[] = ["highJump", "poleVault"];

  /** An upright's diameter, metres. An estimate, not read at a source. */
  export const UPRIGHT: number = 0.05;

  /**
   * How far the uprights stand above the bar, metres: World Athletics asks at
   * least 0.10 m above the greatest height, as secondary summaries give it.
   */
  export const ABOVE: number = 0.1;

  /** The thickness of the box's floor and stop board, metres: an estimate. */
  export const PLATE: number = 0.02;

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = {
    height: "m",
    length: "m",
    diameter: "m",
    span: "m",
    setback: "m",
    boxLength: "m",
    boxFloor: "m",
    boxDepth: "m",
    boxWidth: "m",
    boxEnd: "m",
    mass: "kg",
  };

  /** The band of each free dimension, by kind. */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Partial<Record<Dimension, IAutoMovieArchetypeBand>>>>
  > = {
    highJump: {
      height: AutoMovieArchetypeBand.metres(
        1,
        2.45,
        "the height the competition sets, from a beginner's 1 m to the 2.45 m men's world record (World Athletics records); a setting, not a measurement",
        true,
      ),
      length: AutoMovieArchetypeBand.metres(3.98, 4.02, HIGH_JUMP_RULES_SOURCE),
      diameter: AutoMovieArchetypeBand.metres(
        0.029,
        0.031,
        HIGH_JUMP_BAR_SOURCE,
      ),
      span: AutoMovieArchetypeBand.metres(4, 4.04, HIGH_JUMP_RULES_SOURCE),
      mass: AutoMovieArchetypeBand.of(
        "kg",
        20,
        40,
        "an estimate of two weighted uprights with their bar; no maker's figure was read",
        true,
      ),
    },
    poleVault: {
      height: AutoMovieArchetypeBand.metres(
        2,
        6.3,
        "the height the competition sets, from a beginner's 2 m to the men's world record near 6.3 m; a setting, not a measurement",
        true,
      ),
      length: AutoMovieArchetypeBand.metres(
        4.48,
        4.52,
        `${HIGH_JUMP_WA_SOURCE}, Technical Rule 26.7: the crossbar 4.50 m +/- 0.02 m long in the pole vault`,
      ),
      diameter: AutoMovieArchetypeBand.metres(
        0.029,
        0.031,
        HIGH_JUMP_BAR_SOURCE,
      ),
      span: AutoMovieArchetypeBand.metres(
        4.28,
        4.37,
        `${HIGH_JUMP_WA_SOURCE}, Technical Rule 28.10: the pegs 4.28 to 4.37 m apart`,
      ),
      setback: AutoMovieArchetypeBand.metres(
        0,
        0.8,
        `${HIGH_JUMP_WA_SOURCE}, Figure (c) TR28: the standards from the zero line to 0.80 m beyond it`,
      ),
      boxLength: AutoMovieArchetypeBand.metres(1.08, 1.08, HIGH_JUMP_BOX_SOURCE),
      boxFloor: AutoMovieArchetypeBand.metres(1, 1, HIGH_JUMP_BOX_SOURCE),
      boxDepth: AutoMovieArchetypeBand.metres(0.2, 0.2, HIGH_JUMP_BOX_SOURCE),
      boxWidth: AutoMovieArchetypeBand.metres(0.6, 0.6, HIGH_JUMP_BOX_SOURCE),
      boxEnd: AutoMovieArchetypeBand.metres(0.15, 0.15, HIGH_JUMP_BOX_SOURCE),
      mass: AutoMovieArchetypeBand.of(
        "kg",
        60,
        120,
        "an estimate of two pole vault standards with their bar and box; no maker's figure was read",
        true,
      ),
    },
  };
}
