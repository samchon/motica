import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { POOL_EDGE_BANDS } from "../internal/field-and-court/POOL_EDGE_BANDS";
import { POOL_EDGE_ESTIMATES } from "../internal/field-and-court/POOL_EDGE_ESTIMATES";
import { POOL_EDGE_UNITS } from "../internal/field-and-court/POOL_EDGE_UNITS";
import { createPoolEdgeArchetype } from "../internal/field-and-court/createPoolEdgeArchetype";

/** Constructs the pool edge archetype from its recipe. */
export namespace AutoMovieArchetypePoolEdge {
  /**
   * The kinds:
   *
   * - `deckEdge`: the pool's deck edge alone.
   * - `startingPlatform`: the deck edge with a starting platform on it.
   */
  export type Kind = "deckEdge" | "startingPlatform";

  /**
   * Pool-edge contact identifiers, in the model's local frame.
   *
   * Both kinds expose `deck`, `deckFace`, `wall`, `edge`, `water`, and
   * `restLedge`. `startingPlatform` also exposes `platform`, `front`, and
   * `backstrokeGrip`. See {@link create} for their frames and uses.
   */
  export type Affordance =
    | "deck"
    | "deckFace"
    | "wall"
    | "edge"
    | "water"
    | "restLedge"
    | "platform"
    | "front"
    | "backstrokeGrip";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `width`: the segment along `X`, one lane.
   * - `freeboard`: the deck above the water.
   * - `poolDepth`: the water's depth at the wall.
   * - `ledgeDepth`, `ledgeWidth`: the rest ledge's top below the water and its
   *   width out from the wall.
   * - `platformHeight`: the platform's top above the water, at its middle.
   * - `platformSize`: its top, square.
   * - `slope`: its top's fall toward the water, degrees.
   * - `gripHeight`: the backstroke grip above the water.
   * - `mass`: kilograms.
   */
  export type Dimension =
    | "width"
    | "freeboard"
    | "poolDepth"
    | "ledgeDepth"
    | "ledgeWidth"
    | "platformHeight"
    | "platformSize"
    | "gripHeight"
    | "slope"
    | "mass";

  /**
   * The parameters: the kind, and any free dimension fixed to a value inside
   * its band.
   */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Which segment. */
    kind: Kind;

    /** The model's id, unique in a scene; `poolEdge` when absent. */
    id?: string;
  }

  /**
   * Build a pool end-wall segment and its deck and water contacts.
   *
   * The deck lip is at the origin, `+X` spans the lane, and `+Z` points into
   * the pool. The deck extends behind the lip along `-Z`. The `water` surface
   * is `freeboard` metres below the lip and the floor is `poolDepth` below
   * that.
   *
   * `deck` marks the lip. `edge` is the transverse ledge, with its normal up.
   * `deckFace` and `wall` are bounded surfaces on the same wall part. The deck
   * face points up and carries palm and foot contact during `edgeExit`. The
   * wall face points into the pool. `restLedge` marks the submerged ledge's
   * outer edge.
   *
   * A `startingPlatform` adds the sloping `platform` face, its `front` ledge,
   * and the horizontal `backstrokeGrip` bar. A separate ladder can be placed at
   * the wall.
   *
   * @param params Segment kind, optional scene ID and fixed dimensions.
   * @param seed Draws omitted dimensions within their bands. Omit it to use
   *   each band's midpoint.
   * @returns The admitted model or findings about the authored inputs.
   */
  export function create(
    params: AutoMovieArchetypePoolEdge.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypePoolEdge.Affordance,
    AutoMovieArchetypePoolEdge.Dimension
  > {
    return createPoolEdgeArchetype(params, seed);
  }

  /** Every kind, for a caller that reads one at run time. */
  export const KINDS: readonly Kind[] = ["deckEdge", "startingPlatform"];

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = POOL_EDGE_UNITS;

  /**
   * Construction sizes in metres.
   *
   * `deck` extends behind the lip and sets the depth of `deckFace`. `ledge` is
   * the rest ledge thickness. `slab` is the 0.04 m starting platform top
   * thickness from FR 2.7. `recess` measures how far the pedestal stands behind
   * the wall, and `grip` is the bar's drawn diameter. The other sizes are
   * staging estimates.
   */
  export const ESTIMATES: Readonly<IEstimates> = POOL_EDGE_ESTIMATES;

  /** The band of each free dimension, by kind. */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Partial<Record<Dimension, IAutoMovieArchetypeBand>>>>
  > = POOL_EDGE_BANDS;

  /** The pool edge's construction sizes, the shape of `ESTIMATES`. */
  export interface IEstimates {
    /** How far the deck extends behind the lip, setting `deckFace`, metres. */
    deck: number;

    /** The rest ledge's thickness, metres. */
    ledge: number;

    /** The starting platform top's thickness, metres, from FR 2.7. */
    slab: number;

    /** How far the pedestal stands behind the wall, metres. */
    recess: number;

    /** The grab bar's drawn diameter, metres. */
    grip: number;
  }
}
