import type { IAutoMovieTransform } from "@automovie/interface";

import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { SWING_BANDS } from "../internal/mounted-fixtures/SWING_BANDS";
import { SWING_UNITS } from "../internal/mounted-fixtures/SWING_UNITS";
import { createSwingArchetype } from "../internal/mounted-fixtures/createSwingArchetype";
import { seatSwingArchetype } from "../internal/mounted-fixtures/seatSwingArchetype";
import { rideSwing } from "../internal/playground-mechanisms/rideSwing";

/** Constructs the swing archetype from its recipe. */
export namespace AutoMovieArchetypeSwing {
  /**
   * A playground swing: a crossbeam on two posts and a seat hung on two chains
   * from the beam's pivot axis.
   *
   * The pivot axis runs along `x` at `y = pivot`, `z = 0`, above the ground at
   * `y = 0`; the seat hangs below it and swings in the `y`-`z` plane. This
   * model draws the fixed frame. The seat with its chains is a separate rigid
   * model, `AutoMovieArchetypeSwing.seat`, whose origin is the pivot, so a
   * rotation of its frame about the pivot axis swings it
   * (`AutoMovieArchetypeSwing.ride`).
   *
   * @param params Fixed dimensions.
   * @param seed The seed for any unfixed dimension.
   * @returns The admitted model or findings about the authored inputs.
   */
  export function create(
    params: AutoMovieArchetypeSwing.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeSwing.Affordance,
    AutoMovieArchetypeSwing.Dimension
  > {
    return createSwingArchetype(params, seed);
  }

  /* The swing's dimensions and its hanging seat. */
  /**
   * The frame's affordance id `ground`: the ground under the beam, an unrotated
   * surface frame at the origin with `+Y` up, where a rider stands, pushes off
   * and lands. It spans the posts along `X`, the seat's width plus 0.6 m, and
   * twice the `pivot` height along `Z`, the seat's swing.
   */
  export type Affordance = "ground";

  /**
   * Beam height, seat clearance, seat width and depth and the chain grips'
   * height above the seat in metres, and frame mass in kilograms.
   */
  export type Dimension =
    | "pivot"
    | "clearance"
    | "seatWidth"
    | "seatDepth"
    | "grip"
    | "mass";

  /**
   * The hanging seat's affordance ids, in the seat's own frame, whose origin is
   * the pivot:
   *
   * - `seat`: the sitting surface, `length` below the pivot, an unrotated seat
   *   frame at its front edge on `+Z`, `seatWidth` wide and `seatDepth` deep.
   * - `leftChain`, `rightChain`: where the seated rider holds the chains on `+X`
   *   and `-X`, the swing's `grip` above the seat. Each is a 0.2 m handle a
   *   hand grips in a power grip round its 20 mm, with `+X` up the chain and
   *   `+Y` along `-Z`; any turn about it is the same grasp.
   */
  export type SeatAffordance = "seat" | "leftChain" | "rightChain";

  /**
   * The hanging seat's hanging length, width and depth in metres, and mass in
   * kilograms.
   */
  export type SeatDimension = "length" | "width" | "depth" | "mass";

  /** The dimensions the author fixes inside their bands. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** The scene's model identifier, `swing` when omitted. */
    id?: string;
  }

  /** Units recorded in the model's draw provenance. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = SWING_UNITS;

  /** The dimensions' bands. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    SWING_BANDS;

  /**
   * The seat with its chains as one rigid model whose origin is the pivot: the
   * sitting surface hangs `length` below it, and each chain grip is the swing's
   * `grip` above the seat on its chain.
   *
   * @param swing The swing whose seat this is.
   * @returns The hanging seat model.
   */
  export function seat(
    swing: Pick<AutoMovieArchetype<Affordance, Dimension>, "dimensions">,
  ): AutoMovieArchetype<SeatAffordance, SeatDimension> {
    return seatSwingArchetype(swing);
  }

  /* The swing's ride and its contract. */
  /**
   * A pumped playground swing on the ride's clock: the hanging seat model
   * (`AutoMovieArchetypeSwing.seat`) turns about the beam's pivot axis by the
   * swing angle, positive toward `+Z`.
   *
   * The seat is a simple pendulum of the hanging length to the seated centre of
   * mass, with angular frequency `sqrt(g / length)`. Seated pumping, by the
   * rider turning the body at each turning point, adds a fixed angle to the
   * amplitude every half swing (Wirkus, Rand and Ruina, "How to pump a swing",
   * College Math J 29:266, 1998,
   * https://www.maa.org/pubs/CMJ_September98.html). Each half swing runs from
   * one turning point to the next on a cosine whose two ends are those turning
   * points, so the seat is still at each turning point and its path stays
   * smooth while the amplitude grows. Half swings without pumping keep their
   * amplitude.
   *
   * @param swing The installed swing frame.
   * @param placement Its world placement.
   * @param ride The start, the pumped half swings and the angle each adds.
   * @returns The seat's frame and the turning points on the ride's clock.
   * The failure reports these input findings. For a hanging length, start angle or
   *   increment out of range.
   */
  export function ride(
    swing: AutoMovieArchetype<"ground", AutoMovieArchetypeSwing.Dimension>,
    placement: IAutoMovieTransform,
    ride: AutoMovieArchetypeSwing.IRideParams,
  ): AutoMovieArchetype.IAdmission<AutoMovieArchetypeSwing.IRideResult> {
    return rideSwing(swing, placement, ride);
  }

  /** How the swing is set going and pumped. */
  export interface IRideParams {
    /** Pivot to the seated centre of mass, metres. */
    length: number;

    /** The swing angle at second 0, a turning point, degrees toward `+Z`. */
    start: number;

    /**
     * Whole number of half swings the ride lasts; each takes pi / sqrt(g /
     * length) seconds, with standard gravity g.
     *
     * @multipleOf 1
     */
    halves: number;

    /**
     * Whole number of leading half swings that gain `increment`, at most
     * `halves`; later half swings keep their amplitude.
     *
     * @multipleOf 1
     */
    pumps: number;

    /** The angle each pumped half swing adds to the amplitude, degrees. */
    increment: number;
  }

  /** One running swing's readers. */
  export interface IRideResult {
    /** Seconds from one turning point to the next. */
    half: number;

    /** The swing angle at each turning point, degrees, starting at second 0. */
    turns: readonly number[];

    /**
     * The swing angle at a ride second, degrees toward `+Z`.
     *
     * @param t Ride second.
     * @returns The angle.
     */
    angle(t: number): number;

    /**
     * The hanging seat model's world frame at a ride second.
     *
     * @param t Ride second.
     * @returns The frame.
     */
    seat(t: number): IAutoMovieTransform;
  }
}
