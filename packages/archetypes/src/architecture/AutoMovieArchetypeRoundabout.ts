import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { ROUNDABOUT_BANDS } from "../internal/mounted-fixtures/ROUNDABOUT_BANDS";
import { ROUNDABOUT_UNITS } from "../internal/mounted-fixtures/ROUNDABOUT_UNITS";
import { createRoundaboutArchetype } from "../internal/mounted-fixtures/createRoundaboutArchetype";
import { discRoundaboutArchetype } from "../internal/mounted-fixtures/discRoundaboutArchetype";

/** Constructs the roundabout archetype from its recipe. */
export namespace AutoMovieArchetypeRoundabout {
  /**
   * A playground roundabout's base: the spindle the disc turns on, whose axis
   * is `+y` through the origin, with the ground at `y = 0`.
   *
   * The rotating disc with its grab bars is a separate rigid model,
   * `AutoMovieArchetypeRoundabout.disc`, whose origin is on the spindle at
   * ground level, so a rotation of its frame about `+y` turns it
   * (`AutoMovieArchetypeRoundaboutRide.ride`).
   *
   * @param params Fixed dimensions.
   * @param seed The seed for any unfixed dimension.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeRoundabout.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeRoundabout.Affordance,
    AutoMovieArchetypeRoundabout.Dimension
  > {
    return createRoundaboutArchetype(params, seed);
  }

  /* The roundabout's dimensions and its rotating disc. */
  /**
   * The base's affordance id `ground`: the ground round the spindle, an
   * unrotated surface frame at the origin with `+Y` up, a square the disc's
   * diameter plus 2 m on a side, where riders stand, step on and push off.
   */
  export type Affordance = "ground";

  /** Disc radius and platform height in metres, and base mass in kilograms. */
  export type Dimension = "radius" | "height" | "mass";

  /**
   * The disc's affordance ids, in the disc's own frame, which turns about `+Y`:
   *
   * - `platform`: the disc's top at its centre, `height` above the ground, an
   *   unrotated surface frame the disc's diameter across, where riders stand or
   *   sit.
   * - `bar0` to `bar3`: the four grab bars, bar `k` at `k` quarter turns from
   *   `+Z` toward `+X`, 0.1 m inboard of the rim and 0.7 m above the platform.
   *   Each is a 0.2 m upright handle a hand grips in a power grip round its 30
   *   mm, its `+X` up and its `+Y` pointing out toward the rim; any turn about
   *   it is the same grasp.
   */
  export type DiscAffordance = "platform" | "bar0" | "bar1" | "bar2" | "bar3";

  /** The disc's radius and height in metres and mass in kilograms. */
  export type DiscDimension = "radius" | "height" | "mass";

  /** The dimensions the author fixes inside their bands. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** The scene's model identifier, `roundabout` when omitted. */
    id?: string;
  }

  /** Units recorded in the model's draw provenance. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = ROUNDABOUT_UNITS;

  /** The dimensions' bands. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    ROUNDABOUT_BANDS;

  /**
   * The disc with its four grab bars as one rigid model whose origin is on the
   * spindle at ground level: the platform's top at the roundabout's height, bar
   * `k` at the angle `k` quarter turns from `+z` toward `+x`, just inboard of
   * the rim.
   *
   * @param roundabout The roundabout whose disc this is.
   * @returns The disc model.
   */
  export function disc(
    roundabout: Pick<AutoMovieArchetype<Affordance, Dimension>, "dimensions">,
  ): AutoMovieArchetype<DiscAffordance, DiscDimension> {
    return discRoundaboutArchetype(roundabout);
  }
}
