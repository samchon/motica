import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createBunkBedArchetype } from "../internal/bed-geometry/createBunkBedArchetype";
import { type AutoMovieArchetypeBed } from "./AutoMovieArchetypeBed";

/** Constructs two stacked mattress surfaces with fixed upper guards. */
export namespace AutoMovieArchetypeBunkBed {
  /**
   * Build a bunk bed with two 0.90 by 2.00 metre mattresses.
   *
   * @param params Optional ID and fixed dimensions from the bunk bands. The ID
   *   defaults to `bed`.
   * @param seed Numeric seed for omitted settings. Without it the lower and
   *   upper mattress tops are 0.345 and 1.255 metres above the floor.
   * @returns The admitted model or independent authored input findings.continuous `-X` `guard` bar.

   */
  export function create(
    params: AutoMovieArchetypeBunkBed.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeBunkBed.Affordance,
    AutoMovieArchetypeBunkBed.Dimension
  > {
    return createBunkBedArchetype(params, seed);
  }

  /**
   * Mattress and outer frame geometry in metres, including `gap` between
   * supports and `clearance` to the lower support, plus mass in kilograms.
   */
  export type Dimension =
    | "clearance"
    | "gap"
    | "height"
    | "length"
    | "mass"
    | "overallLength"
    | "overallWidth"
    | "thickness"
    | "width";

  /**
   * The affordance ids. The bed's head is toward `-Z`:
   *
   * - `surface`: the lower mattress's top, `clearance` plus the mattress
   *   `thickness` above the floor, an unrotated surface frame at its centre,
   *   `width` along `X` by `length` along `Z`, where a sleeper lies.
   * - `leftSide`, `rightSide`: the lower mattress's long edges on `+X` and `-X`,
   *   seats facing outward where a person sits on the bed's edge. Each frame
   *   sits at the edge's middle with `+Y` up; the seat runs the bed's `length`
   *   and reaches half the `width` in.
   * - `upper`: the upper mattress's top, framed like `surface`; the upper
   *   mattress rests `gap` above the lower one.
   * - `guard`: the continuous guardrail along the upper bed's `-X` side, a bar a
   *   hand grips in a power grip round its 30 mm, its top 130 mm above the
   *   thickest upper mattress. It runs between the posts, framed at its middle
   *   with `+X` along `+Z` and `+Y` pointing out along `-X`; any turn about it
   *   is the same grasp.
   */
  export type Affordance =
    | "guard"
    | "leftSide"
    | "rightSide"
    | "surface"
    | "upper";

  /**
   * Optional ID and fixed applicable bunk dimensions, including mattress
   * thickness and empty bed mass.
   */
  export type IParams = Pick<
    AutoMovieArchetypeBed.IParams,
    | "id"
    | "width"
    | "length"
    | "height"
    | "thickness"
    | "overallLength"
    | "overallWidth"
    | "clearance"
    | "gap"
    | "mass"
  >;
}
