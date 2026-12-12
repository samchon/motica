import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { VAULTING_POLE_BANDS } from "../internal/sport-implements/VAULTING_POLE_BANDS";
import { VAULTING_POLE_BREAK } from "../internal/sport-implements/VAULTING_POLE_BREAK";
import { VAULTING_POLE_HAND } from "../internal/sport-implements/VAULTING_POLE_HAND";
import { VAULTING_POLE_SERIES } from "../internal/sport-implements/VAULTING_POLE_SERIES";
import { VAULTING_POLE_STAGES } from "../internal/sport-implements/VAULTING_POLE_STAGES";
import { VAULTING_POLE_TOLERANCE } from "../internal/sport-implements/VAULTING_POLE_TOLERANCE";
import { VAULTING_POLE_UNITS } from "../internal/sport-implements/VAULTING_POLE_UNITS";
import { createVaultingPoleArchetype } from "../internal/sport-implements/createVaultingPoleArchetype";

/** Constructs the vaulting pole archetype from its recipe. */
export namespace AutoMovieArchetypeVaultingPole {
  /**
   * A vaulting pole: a long, smooth tube a vaulter runs with, plants in the box
   * and swings on.
   *
   * The pole stands on its plant end at the origin, its length along `+Y`.
   * `tip` is the plant end, its `+Y` pointing out of the end along the pole, so
   * a planting act puts it on the floor or in the box. The two hands hold it in
   * two bands near the top: `topGrip`, the upper hand's, and `lowerGrip`, the
   * lower hand's below it, each a `handle` along the pole whose sites name a
   * hand's place; `shaft` is the whole tube as one two-hand bar, for a carry or
   * a pick-up anywhere along it. `rating` is the maker's stiffness rating, the
   * vaulter's weight the pole is made for, kilograms.
   *
   * The pole bends as a chain of straight links on hinges (`bend1` up to
   * `bend<n-1>`), the arc from the plant end to the top hand's band cut into
   * `n` equal links: the topmost link, which carries both bands' top and the
   * pole's top end, is fixed in the model, and each hinge turns the link below
   * it about `+X`, riding the hinge above, so a positive travel bows the pole
   * toward `+Z`, away from the hands that take it from `-Z`, and a negative one
   * toward `-Z`, as a round tube bends either way; `tip` rides the lowest
   * hinge. The links are Godot's even-length tessellation of that arc
   * (`TOLERANCE`, `STAGES`): halved while longer than 0.2 m, at most five
   * times. Each hinge travels the turn the greatest curvature of the pinned
   * elastica (`pinnedElastica`) whose chord has shortened to `BREAK` of its
   * arc, the deepest bend a fibreglass pole survives, gives over one link.
   *
   * @param params The pole's series and any dimension the author fixes.
   * @param seed The seed that draws the series when it is not given and every
   *   dimension left free inside its band; absent, the first series and the
   *   middle of each band.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeVaultingPole.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeVaultingPole.Affordance,
    AutoMovieArchetypeVaultingPole.Dimension
  > {
    return createVaultingPoleArchetype(params, seed);
  }

  /**
   * A hand's breadth along the pole, metres: the run of one grip band. An
   * estimate, not read at a source.
   */
  export const HAND: number = VAULTING_POLE_HAND;

  /**
   * The shortest chord a bending pole reaches, a share of its arc from the
   * plant end to the top hand: a fibreglass pole breaks when bent further than
   * to about 60 % of its length (Linthorne 2000, Sports Engineering 3:205-218,
   * "Flexible-pole model").
   */
  export const BREAK: number = VAULTING_POLE_BREAK;

  /**
   * The longest link of the chain, metres: Godot's even-length tessellation
   * halves a segment while it is longer than this (`Curve3D`'s
   * `tessellate_even_length`, `tolerance_length` 0.2; godotengine/godot
   * `scene/resources/curve.cpp`, `_bake_segment3d_even_length`, at
   * eabb9a63d4bc70cd87e50d6af152f841ea549972, MIT, "Copyright (c) 2014-present
   * Godot Engine contributors").
   */
  export const TOLERANCE: number = VAULTING_POLE_TOLERANCE;

  /**
   * The most times the chain's arc is halved: the same tessellation's
   * `max_stages`, 5.
   */
  export const STAGES: number = VAULTING_POLE_STAGES;

  /** A hinge of the chain, by its place from the plant end. */
  export type Bend = `bend${number}`;

  /**
   * The affordance ids:
   *
   * - `tip`: the plant end at the bottom, facing down along the pole.
   * - `topGrip`: the upper hand's band near the top, taken from `-Z`.
   * - `lowerGrip`: the lower hand's band, `spacing` below the upper.
   * - `shaft`: the whole pole as one two-hand bar.
   * - `bend<k>`: the chain's hinges, the `k`th link's top from the plant end.
   */
  export type Affordance = "tip" | "topGrip" | "lowerGrip" | "shaft" | Bend;

  /** What rides a hinge: the hinge, none on the topmost link. */
  export interface IRidden {
    /** The hinge; absent on the topmost link. */
    rides?: Bend;
  }

  /**
   * The free dimensions, metres unless stated:
   *
   * - `length`: from the plant end to the top.
   * - `diameter`: the tube's.
   * - `hold`: the upper hand's top edge below the pole's top.
   * - `spacing`: the lower hand below the upper.
   * - `mass`: kilograms.
   * - `rating`: the maker's stiffness rating, kilograms: the vaulter's weight the
   *   pole is made for.
   */
  export type Dimension =
    | "length"
    | "diameter"
    | "hold"
    | "spacing"
    | "mass"
    | "rating";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = VAULTING_POLE_UNITS;

  /** UCS Spirit's series read with a length. */
  export type Series = "235" | "305" | "520";

  /**
   * Each series' length, metres, the default first: UCS Spirit's poles run
   * "from 7 ft 8 in (the 235 series) to 17 ft 1 in (the 520 series)"
   * (https://ucsspirit.com/products/ucs-spirit-vaulting-poles), and its 305
   * series pole is 10 ft, rated 90 lb (https://spiritpoles.com/305-40-10-90lb).
   * The full series list was not readable, so only these three are built.
   */
  export const SERIES: Readonly<
    Record<Series, Readonly<Partial<Record<Dimension, number>>>>
  > = VAULTING_POLE_SERIES;

  /**
   * The parameters: the series, and any free dimension fixed to a value inside
   * its band.
   */
  export interface IParams extends Partial<
    Record<Exclude<Dimension, "length">, number>
  > {
    /** UCS Spirit's series; drawn from the seed when absent. */
    series?: Series;

    /** The model's id, unique in a scene; `vaultingPole` when absent. */
    id?: string;
  }

  /** The band of each free dimension. */
  export const BANDS: Readonly<
    Record<Exclude<Dimension, "length">, IAutoMovieArchetypeBand>
  > = VAULTING_POLE_BANDS;
}
