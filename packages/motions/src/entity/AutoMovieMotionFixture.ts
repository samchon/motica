import {
  AutoMovieEngineMotionHop,
  type IAutoMovieEngineKernelError,
} from "@automovie/engine";
import type {
  IAutoMovieEntity,
  IAutoMovieMotionEntityPlan,
  IAutoMovieMotionError,
  IAutoMovieMotionFixture,
  IAutoMovieResult,
} from "@automovie/interface";

import { conveyor as conveyorImplementation } from "../internal/entity-interaction/fixture-motion/conveyor";
import { elevator as elevatorImplementation } from "../internal/entity-interaction/fixture-motion/elevator";
import { hammock as hammockImplementation } from "../internal/entity-interaction/fixture-motion/hammock";
import { pogo as pogoImplementation } from "../internal/entity-interaction/fixture-motion/pogo";
import { seesaw as seesawImplementation } from "../internal/entity-interaction/fixture-motion/seesaw";
import { swing as swingImplementation } from "../internal/entity-interaction/fixture-motion/swing";
import { turntable as turntableImplementation } from "../internal/entity-interaction/fixture-motion/turntable";

/**
 * Fixture laws: an escalator or moving walkway running, a playground swing
 * pumped, a seesaw rocked, a turntable pushed and an elevator riding its
 * trips, each a closed-form pose of its installed entity over film seconds.
 *
 * A conveyor's treads and handrails ride one band travel
 * (`AutoMovieEngineMotionConveyor`), as EN 115-1 couples them. A swing's half
 * swings run between their turning points. An elevator car rides the
 * jerk-limited S-curve of `AutoMovieEngineMotionProfile` between landings,
 * and its doors open and shut on the minimum-jerk profile.
 */
export namespace AutoMovieMotionFixture {
  /** A hammock with a fixed line between the two anchors. */
  export interface IHammock<Link extends string> extends Omit<
    IAutoMovieMotionFixture.ISwingProps<Link>,
    "hanger" | "start" | "pumps" | "increment"
  > {
    /** The cradle's revolute link, with its axis through both anchors. */
    hanger: Link;

    /**
     * The first turning angle in degrees, from -15 through 15.
     *
     * @minimum -15
     * @maximum 15
     */
    start: number;
  }

  /**
   * Sway a loaded hammock about its fixed anchor line without pumping.
   *
   * Rig the loaded cradle as a revolute link with both rope attachments on
   * its axis, and give the perpendicular distance to the occupied centre of
   * mass as `length`. The small-angle sway keeps both attachments fixed and
   * holds the first and last turning angles outside the authored span.
   *
   * @param props The installed cradle and its release angle and clock.
   * @returns The sway with `turn` cues in film seconds, or a held cradle and its findings.
   * @see {@link swing} for the pendulum's clock and angle reader.
   * @see {@link https://github.com/google-deepmind/dm_control/blob/9a220fc061bdd180eaf318b02b2b27afeeebbab1/dm_control/suite/pendulum.xml#L16-L20 | dm_control's gravity-loaded hinge, Apache-2.0}
   */
  export function hammock<Link extends string>(
    props: IHammock<Link>,
  ): IAutoMovieMotionFixture.IResult<Link> {
    return hammockImplementation<Link>(props);
  }

  /** A spring-loaded pogo stick hopping in place. */
  export interface IPogo<Link extends string> {
    /** The stick, with its model origin at the moving spring attachment. */
    entity: IAutoMovieEntity<Link>;

    /** A free prismatic tip with travel along +Y in the unrotated root frame. */
    tip: NoInfer<Link>;

    /** Film second of the first touchdown. */
    start: number;

    /** The effective rider mass and the in-place spring and support settings. */
    hop: Omit<AutoMovieEngineMotionHop.IProps, "direction" | "distance">;
  }

  /** The spring motion or its available entry with fixture or hop findings. */
  export type IPogoResult<Link extends string> =
    IAutoMovieResult<IAutoMovieMotionEntityPlan<Link> | null, IPogoError>;

  /** Binding and placement findings or the original spring kernel constraint. */
  export type IPogoError = IAutoMovieMotionError | IAutoMovieEngineKernelError<AutoMovieEngineMotionHop.RefusalKind>;

  /**
   * Bounce a pogo stick repeatedly against one fixed ground point.
   *
   * Put the tip at `-hop.leg` on the model's Y axis in its rest pose. The
   * pogo body drops during stance while the tip's positive prismatic travel
   * keeps its contact fixed. The spring returns to rest before flight. Each
   * touchdown, takeoff and apex uses the same film clock as the entity pose.
   *
   * @param props The stick rig, first touchdown and spring-mass settings.
   * @returns The posed stick, or the available entry with the original hop or fixture findings.
   * @see {@link AutoMovieEngineMotionHop.prepare} for the spring and flight phases.
   * @see {@link https://github.com/erincatto/box2d/blob/178495ba35695aefe9c321e569d2277f06db3b90/src/prismatic_joint.c | Box2D's axial spring and joint limits, MIT}
   * @see {@link https://github.com/ethz-adrl/towr/blob/d6c6787aba07302b44cb6e19b9356abdb34be594/towr/src/monoped_gait_generator.cc | TOWR's alternating support and flight, BSD-3-Clause}
   */
  export function pogo<Link extends string>(
    props: IPogo<Link>,
  ): IPogoResult<Link> {
    return pogoImplementation<Link>(props);
  }

  /**
   * Run a conveyor at its rated speed.
   *
   * The band's travel at a film second is `direction · speed · (seconds −
   * epoch)`: the band link's value, and the travel every tread rides. A tread
   * stays level. A handrail point is `offset` across and `height` above the
   * tread under it, moving with it. The plan publishes the `tread` cycle, one
   * turn per pitch of travel, and never settles. The rated speed is admitted
   * against EN 115-1: an escalator inclined at most 30 degrees runs at most
   * 0.75 m/s, one up to 35 degrees at most 0.5 m/s, and none steeper; a moving
   * walkway is inclined at most 12 degrees and runs at most 0.75 m/s (KONE,
   * Escalator planning guide, section 5.4).
   *
   * @param props The fixture, its band, speed, direction and rails.
   * @returns The running conveyor, or the installed pose with a refusal: a speed that is not positive
   *   or exceeds its bound, an incline past its kind's, a pitch that is not
   *   positive, a band link the rig lacks or that is not prismatic, rails that
   *   share a name, or a path with no loop.
   */
  export function conveyor<Link extends string>(
    props: IAutoMovieMotionFixture.IConveyorProps<Link>,
  ): IAutoMovieMotionFixture.IConveyorResult<Link> {
    return conveyorImplementation<Link>(props);
  }
  /**
   * Swing a pumped playground swing.
   *
   * The seat is a simple pendulum of the hanging length to the seated centre of
   * mass, with angular frequency `ω = sqrt(g / length)`. Each half swing runs
   * from one turning point to the next on a cosine whose ends are those points,
   * `θ = (a + b) / 2 + ((a − b) / 2) cos(ω τ)`, so the seat is still at each
   * turning point and its path stays smooth while the amplitude grows. A pumped
   * half swing ends one increment wider than it began, capped at 59 degrees;
   * the rest keep their amplitude. The hanger's value is the swing angle. The
   * plan publishes the `swing` cycle, one turn per two half swings, and a
   * `turn<k>` instant at each turning point after the first.
   *
   * @param props The frame, its hanger, the pendulum and the pumping.
   * @returns The plan, or the installed pose with a refusal: a hanger the rig lacks or that is not
   *   revolute, a length that is not positive, a start at 60 degrees or more,
   *   or an increment outside `[0, 15)`, or more pumps than half swings.
   */
  export function swing<Link extends string>(
    props: IAutoMovieMotionFixture.ISwingProps<Link>,
  ): IAutoMovieMotionFixture.IResult<Link> {
    return swingImplementation<Link>(props);
  }

  /**
   * Rock a seesaw between its ground stops on a rider's push-off cues.
   *
   * The beam holds level until `settle`, then reaches `limit` degrees over
   * `rock` seconds. Each push-off moves it to the opposite limit in the same
   * duration. Each rock starts and ends at rest on the Flash and Hogan
   * minimum-jerk profile. The beam holds between pushes and after the last. The
   * plan publishes `release`, `landed`, then `push1`, `land1`, and so on.
   * `plan.pose(seconds).travels[beam]` is the beam angle in degrees. Use the
   * `landed` instant to cue a rider who waits for the first end to reach its
   * stop. The plan can be sampled throughout the film.
   *
   * @param props The installed fixture and the explicit release and push-off
   *   times in film seconds. An empty `pushes` list leaves the first end down.
   * @returns The admitted rocks and their cues, with any refusal. On `beam`, name a revolute link. On
   *   `limit`, give a positive angle below 90 degrees whose positive and
   *   negative stops fit the joint. On `rock`, give a positive duration. On
   *   `pushes[index]`, leave at least one rock from the previous cue.
   */
  export function seesaw<Link extends string>(
    props: IAutoMovieMotionFixture.ISeesawProps<Link>,
  ): IAutoMovieMotionFixture.IResult<Link> {
    return seesawImplementation<Link>(props);
  }

  /**
   * Push a turntable through an angle profile and let it coast at release.
   *
   * The spindle holds the push's start angle beforehand and follows the profile
   * until `release`. It then keeps the release's angular rate in degrees per
   * second, with bearing friction omitted. A zero release rate holds the disc.
   * `plan.pose(seconds).travels[spindle]` is the unwrapped angle in degrees.
   * The plan publishes `push` and `release` and can be sampled throughout the
   * film.
   *
   * @param props The installed fixture, its continuous spindle, the angle
   *   profile in degrees and the release time in film seconds.
   * @returns The admitted spindle motion or held pose, with any refusal. On `spindle`, name a continuous link. On
   *   `release`, choose a film second within the push's span, including either
   *   endpoint.
   * @throws {Error} If `AutoMovieEngineMotionProfile.prepare` from
   *   `@automovie/engine` cannot admit `push`.
   */
  export function turntable<Link extends string>(
    props: IAutoMovieMotionFixture.ITurntableProps<Link>,
  ): IAutoMovieMotionFixture.IResult<Link> {
    return turntableImplementation<Link>(props);
  }

  /**
   * Ride an elevator through its trips.
   *
   * Each trip shuts the doors from `start` over `doorTime`, then rides the car
   * from its landing to the trip's on the rated S-curve, whose end follows from
   * the distance and the caps, then opens the doors over `doorTime`; they stay
   * open until the next trip. Doors move on the minimum-jerk profile. A trip to
   * the landing the car stands at only shuts and reopens its doors. The
   * instants are `shut<k>`, `depart<k>`, `arrive<k>` and `open<k>` for the k-th
   * trip from 1.
   *
   * @param props The elevator, its landings, ride, doors and trips.
   * @returns The completed trips or available landing pose, with any refusal: a car link the rig lacks or that is not
   *   prismatic, a door link that is neither prismatic nor revolute, a landing
   *   index outside the landings, a rated cap or door time that is not
   *   positive, or a trip that starts before the previous trip's doors are
   *   open.
   */
  export function elevator<Link extends string>(
    props: IAutoMovieMotionFixture.IElevatorProps<Link>,
  ): IAutoMovieMotionFixture.IResult<Link> {
    return elevatorImplementation<Link>(props);
  }
}
