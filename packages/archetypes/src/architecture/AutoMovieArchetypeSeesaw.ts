import type { IAutoMovieTransform } from "@automovie/interface";

import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { SEESAW_BANDS } from "../internal/mounted-fixtures/SEESAW_BANDS";
import { SEESAW_UNITS } from "../internal/mounted-fixtures/SEESAW_UNITS";
import { beamSeesawArchetype } from "../internal/mounted-fixtures/beamSeesawArchetype";
import { createSeesawArchetype } from "../internal/mounted-fixtures/createSeesawArchetype";
import { rideSeesaw } from "../internal/playground-mechanisms/rideSeesaw";

/** Constructs the seesaw archetype from its recipe. */
export namespace AutoMovieArchetypeSeesaw {
  /**
   * A playground seesaw: a pivot post with a beam along `z` balanced on it, a
   * seat at each end and a handle inboard of each seat.
   *
   * The pivot axis runs along `x` at `y = pivot`, `z = 0`, above the ground at
   * `y = 0`. This model draws the fixed post. The beam with its seats and
   * handles is a separate rigid model, `AutoMovieArchetypeSeesaw.beam`, whose
   * origin is the pivot, so a rotation of its frame about the pivot axis rocks
   * it (`AutoMovieArchetypeSeesaw.ride`).
   *
   * @param params Fixed dimensions.
   * @param seed The seed for any unfixed dimension.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeSeesaw.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeSeesaw.Affordance,
    AutoMovieArchetypeSeesaw.Dimension
  > {
    return createSeesawArchetype(params, seed);
  }

  /* The seesaw's dimensions and its rocking beam. */
  /**
   * The post's affordance id `ground`: the ground under the beam, an unrotated
   * surface frame at the origin with `+Y` up, 1 m along `X` and the beam's
   * `length` along `Z`, where riders stand, push off and land.
   */
  export type Affordance = "ground";

  /** Pivot height and beam length in metres, and post mass in kilograms. */
  export type Dimension = "pivot" | "length" | "mass";

  /**
   * The beam's affordance ids, in the beam's own frame, whose origin is the
   * pivot. Each rider sits facing the pivot:
   *
   * - `frontSeat`, `rearSeat`: the seats near the `+Z` and `-Z` ends, 8 cm above
   *   the beam's axis, each 0.3 m wide and 0.3 m deep. Each frame sits at the
   *   seat's inboard front edge, 0.3 m from its end, with `+Y` up and `+Z`
   *   pointing back toward the end.
   * - `frontLeftHandle`, `frontRightHandle`, `rearLeftHandle`, `rearRightHandle`:
   *   the two hands' places on each end's handle bar, 0.3 m inboard of the seat
   *   and 0.45 m above it, 0.12 m to either side of the beam, named for the
   *   rider's left and right. Each is a 0.1 m handle a hand grips in a power
   *   grip round its 30 mm, with `+X` across the beam and `+Y` pointing toward
   *   that end; any turn about it is the same grasp.
   */
  export type BeamAffordance =
    | "frontSeat"
    | "rearSeat"
    | "frontLeftHandle"
    | "frontRightHandle"
    | "rearLeftHandle"
    | "rearRightHandle";

  /** The beam's length in metres and mass in kilograms. */
  export type BeamDimension = "length" | "mass";

  /** The dimensions the author fixes inside their bands. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** The scene's model identifier, `seesaw` when omitted. */
    id?: string;
  }

  /** Units recorded in the model's draw provenance. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = SEESAW_UNITS;

  /** The dimensions' bands. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    SEESAW_BANDS;

  /**
   * The beam with its seats and handles as one rigid model whose origin is the
   * pivot: the front seat at `+z`, the rear seat at `-z`, each rider facing the
   * pivot with a handle inboard of the seat.
   *
   * @param seesaw The seesaw whose beam this is.
   * @returns The beam model.
   */
  export function beam(
    seesaw: Pick<AutoMovieArchetype<Affordance, Dimension>, "dimensions">,
  ): AutoMovieArchetype<BeamAffordance, BeamDimension> {
    return beamSeesawArchetype(seesaw);
  }

  /* The seesaw's ride and its parameters and readers. */
  /**
   * A seesaw rocked by its riders' push-offs on the ride's clock: the beam
   * model (`AutoMovieArchetypeSeesaw.beam`) turns about the pivot axis,
   * positive lowering the front end at `+z`.
   *
   * The beam is held level while the riders sit, then let go at settle: its
   * front end drops to the ground, the rest angle whose sine is the pivot
   * height over half the beam. Each push-off is a rider's legs driving the low
   * end up: the beam turns from that limit to the other one over `swing`
   * seconds on a minimum-jerk profile, so it leaves and reaches each end at
   * rest.
   *
   * @param seesaw The installed seesaw post.
   * @param placement Its world placement.
   * @param ride The push-off seconds and each rock's duration.
   * @returns The beam's angle, its frame and the low end at each ride second.
   * The failure reports these input findings. For push-offs out of order, or closer
   *   than one rock.
   */
  export function ride(
    seesaw: AutoMovieArchetype<
      AutoMovieArchetypeSeesaw.Affordance,
      AutoMovieArchetypeSeesaw.Dimension
    >,
    placement: IAutoMovieTransform,
    ride: AutoMovieArchetypeSeesaw.IRideParams,
  ): AutoMovieArchetype.IAdmission<AutoMovieArchetypeSeesaw.IRideResult> {
    return rideSeesaw(seesaw, placement, ride);
  }

  /** When the riders push off and how long a rock takes. */
  export interface IRideParams {
    /**
     * The ride second the beam, held level while the riders sit, is let go; its
     * front end then drops to the ground over one rock.
     */
    settle: number;

    /**
     * Ride seconds of each push-off, ascending, each at least one rock after
     * the previous one or the release; the first raises the front end.
     */
    pushes: readonly number[];

    /** Seconds a rock from one end to the other takes. */
    swing: number;
  }

  /** One rocking seesaw's readers. */
  export interface IRideResult {
    /** The beam's angle with an end on the ground, degrees. */
    limit: number;

    /**
     * The beam's angle at a ride second, degrees, positive with the front end
     * down.
     *
     * @param t Ride second.
     * @returns The angle.
     */
    angle(t: number): number;

    /**
     * The beam model's world frame at a ride second.
     *
     * @param t Ride second.
     * @returns The frame.
     */
    beam(t: number): IAutoMovieTransform;
  }
}
