import type {
  IAutoMovieArchetypeError,
  IAutoMovieResult,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IArchetypeTowedGeometryTowedRide } from "../internal/towing-geometry/IArchetypeTowedGeometryTowedRide";
import type { IArchetypeTowedGeometryTowedSample } from "../internal/towing-geometry/IArchetypeTowedGeometryTowedSample";
import type { IArchetypeTowingOptions } from "../internal/towing-geometry/IArchetypeTowingOptions";
import { towedRideArchetype } from "../internal/towing-geometry/towedRideArchetype";
import { articulatedRideArchetype } from "../internal/trajectory/articulatedRideArchetype";
import { prepareAlongRideArchetype } from "../internal/trajectory/prepareAlongRideArchetype";
import type { AutoMovieArchetype } from "./AutoMovieArchetype";
import { AutoMovieArchetypeSpan } from "./AutoMovieArchetypeSpan";
import { AutoMovieArchetypeTrajectory } from "./AutoMovieArchetypeTrajectory";
import { prepareArchetypeOperation } from "../internal/seeded-parameters/prepareArchetypeOperation";

/**
 * A moving support in time: an archetype following a trajectory, with whatever of
 * it moves as it goes.
 *
 * A ride is what the support publishes for whoever is carried by it or walks
 * beside it: at any second, the archetype in its state at that second, the
 * placement of its root in the world, and through `frame` the world frame of
 * any of its contacts, which is the support frame a seated, standing or holding
 * body is kept on. Its named instants are the trajectory's, plus those the support
 * adds, such as a crank's top dead centres or a horse's footfalls.
 */
export namespace AutoMovieArchetypeRide {
  /** The support at a second. */
  export interface ISample<
    Id extends string,
    Dimension extends string,
  > extends IPose<Id, Dimension> {
    /** Where the support is on its trajectory. */
    trajectory: AutoMovieArchetypeTrajectory.IState;

    /**
     * The lines a towing ride lays between the leader and this support at that
     * second, in the world; absent when it lays none.
     */
    lines?: readonly ILineState[];
  }

  /**
   * A line between two independently moving supports, such as a trace from a
   * horse's collar to a cart's single tree, or a driving line from the bit
   * through the terrets to the driver's hands: a round strap through its points
   * in order, each a point of the leader or of the towed support.
   */
  export interface ILine {
    /** The line's id, unique among a ride's lines. */
    id: string;

    /** The strap's radius, metres. */
    radius: number;

    /** The points the line runs through, in order; at least two. */
    points: readonly ILinePoint[];
  }

  /**
   * One point of a line: an end on the leader's posed model, one on the towed
   * support's, or a point a performer holds it at.
   */
  export type ILinePoint = ILineLeaderPoint | ILineTrailerPoint | ILineHeld;

  /** A point attached to the leader's posed model. */
  export interface ILineLeaderPoint {
    /** Identifies a leader anchor. */
    type: "leader";

    /** The end on the leader's model. */
    leader: AutoMovieArchetypeSpan.IEnd;

    /** A leader anchor has no trailer connection. */
    trailer?: never;

    /** A leader anchor has no held point. */
    held?: never;
  }

  /** A point attached to the towed support's posed model. */
  export interface ILineTrailerPoint {
    /** Identifies a trailer anchor. */
    type: "trailer";

    /** The end on the towed support's model. */
    trailer: AutoMovieArchetypeSpan.IEnd;

    /** A trailer anchor has no leader connection. */
    leader?: never;

    /** A trailer anchor has no held point. */
    held?: never;
  }

  /**
   * A line point held by a performer: its world position at each film second,
   * such as a driver's displayed palm, so a held line follows the hand that
   * shakes, takes up or gives it.
   */
  export interface ILineHeld {
    /** Identifies a held point. */
    type: "held";

    /** The held point in the world, metres, at a film second. */
    held: (t: number) => IAutoMovieVector3;

    /** A held point has no leader connection. */
    leader?: never;

    /** A held point has no trailer connection. */
    trailer?: never;
  }

  /** A line at one second. */
  export interface ILineState {
    /** The line's id. */
    id: string;

    /** The strap's radius, metres. */
    radius: number;

    /** Its points in the world, metres, in order. */
    points: readonly IAutoMovieVector3[];
  }

  /**
   * What moves with the trajectory at one of its states: the archetype in its state
   * there and its root's placement in the world.
   */
  export interface IPose<Id extends string, Dimension extends string> {
    /** The archetype in its state at that point of the trajectory. */
    archetype: AutoMovieArchetype<Id, Dimension>;

    /** The sampled expression of a requested articulation, with its playable model. */
    readonly articulation?: IAutoMovieResult<AutoMovieArchetype<Id, Dimension>, IAutoMovieArchetypeError, AutoMovieArchetype<Id, Dimension> | null> | undefined;

    /**
     * The placement of the archetype's root in the world, which may differ from
     * the trajectory's own by a lean or a bob.
     */
    placement: IAutoMovieTransform;

    /**
     * One contact's frame in the archetype's space at this pose, read from what
     * carries it alone, without posing the whole model; undefined, or absent,
     * where only the posed `archetype` places it. A ride's `frame` reads it
     * first, so a carried reader's seat or stirrup does not pose a whole
     * horse.
     *
     * @param id The contact's id, one the archetype declares.
     * @returns The frame, or undefined.
     */
    frame?(id: Id): IAutoMovieTransform | undefined;
  }

  /**
   * An archetype carried along a planned trajectory: its pose and contact frames at
   * any film second.
   */
  export interface IRide<Id extends string, Dimension extends string> {
    /** The planned trajectory. */
    plan: AutoMovieArchetypeTrajectory.IPlan;

    /** The film second the ride ends, its trajectory's `duration`. */
    duration: number;

    /** Named instants in time order. */
    instants: readonly IRideInstant[];

    /**
     * The support at a second, held at its start before its trajectory begins and
     * at its end after it ends.
     */
    at: (t: number) => ISample<Id, Dimension>;

    /** Read a model and contacts from one shared sample, when supported. */
    read?(t: number): IReading<Id, Dimension>;

    /**
     * The world frame of one of the support's contacts at a second, seconds
     * held to the ride as `at` holds them; an id the archetype lacks is refused
     * as `AutoMovieArchetype.affordance` refuses it.
     */
    frame(id: Id, t: number): IAutoMovieTransform;
  }

  /** The model and world contact queries of one sampled ride state. */
  export interface IReading<Id extends string, Dimension extends string> {
    /** The ride's model at the sampled second. */
    sample: ISample<Id, Dimension>;

    /** The world frame of one contact at the sampled second. */
    frame(id: Id): IAutoMovieTransform;
  }

  /** The world placement and selected contact frames at one tow instant. */
  export type ITowedSample<Id extends string> =
    IArchetypeTowedGeometryTowedSample<Id>;

  /** A ride with an exact arbitrary-time contact query for the towed support. */
  export type ITowedRide<
    Id extends string,
    Dimension extends string,
  > = IArchetypeTowedGeometryTowedRide<Id, Dimension>;

  /** A tow that can return the leader it read when placing the trailer. */
  export interface ITowedWithLeader<
    LeaderId extends string,
    LeaderDimension extends string,
    Id extends string,
    Dimension extends string,
  > extends ITowedRide<Id, Dimension> {
    /** Read the leader and the trailer it places at second `t`. */
    readTow(t: number): ITow<LeaderId, LeaderDimension, Id, Dimension>;
  }

  /** The leader and trailer from one tow sample. */
  export interface ITow<
    LeaderId extends string,
    LeaderDimension extends string,
    Id extends string,
    Dimension extends string,
  > {
    /** The towing ride's sample. */
    leader: ISample<LeaderId, LeaderDimension>;

    /** The towed trailer's sample, placed behind `leader`. */
    trailer: ISample<Id, Dimension>;
  }

  /**
   * The towed trailer's support mode with its pose and line edits.
   *
   * A level tow has no producer support, a `singleAxle` tow pitches on the
   * trajectory datum, a `terrain` tow also requires the authored ground reader and
   * a `fixedGround` tow keeps both declared axles grounded. An untagged
   * producer support selects its mode by its own `kind`.
   */
  export type ITowedOptions<
    Id extends string,
    Dimension extends string,
  > = IArchetypeTowingOptions<Id> & ITowedEdits<Id, Dimension>;

  /**
   * A ride of an archetype along a trajectory.
   *
   * @param archetype The support at rest.
   * @param trajectory The trajectory its root follows, or its plan when the caller has
   *   already planned it.
   * @param pose The support's model and root placement at the current trajectory
   *   state and film second. Without a poser the source model follows the
   *   trajectory unchanged.
   * @param instants Instants the support adds to the trajectory's.
   * @returns The ride.
   * The failure reports these input findings. As {@link AutoMovieArchetypeTrajectory.plan}
   *   does for a malformed trajectory.
   */
  export function along<Id extends string, D extends string>(
    archetype: AutoMovieArchetype<Id, D>,
    trajectory: AutoMovieArchetypeTrajectory.ITrajectory | AutoMovieArchetypeTrajectory.IPlan,
    pose?: (
      state: AutoMovieArchetypeTrajectory.IState,
      t: number,
    ) => IPose<Id, D>,
    instants: readonly IAlongInstant[] | undefined = undefined,
  ): AutoMovieArchetype.IAdmission<IRide<Id, D>> {
    return prepareAlongRideArchetype(archetype, trajectory, pose, instants ?? []);
  }

  /**
   * Ride a rigid articulated model. The travel reader is given a contact id
   * when a named frame needs only its carrier's inputs. A foreign or flexible
   * model requests full travels and uses its ordinary poser.
   */
  export function articulated<Id extends string, D extends string>(
    model: AutoMovieArchetype<Id, D>,
    plan: AutoMovieArchetypeTrajectory.IPlan,
    read: (
      state: AutoMovieArchetypeTrajectory.IState,
      t: number,
      contact?: Id,
    ) => Partial<Record<Id, number>>,
    options: IArticulatedOptions | undefined = undefined,
  ): IRide<Id, D> {
    return articulatedRideArchetype<Id, D>(model, plan, read, options);
  }

  /**
   * A trailer towed by a leader: the trailer's coupling held on the leader's
   * hitch at every second, and its axle following as a single-axle trailer
   * does, its heading lagging into the turns.
   *
   * The trailer is drawn by any ride, a car's, a horse's or a cart's along a
   * trajectory. Its axle line, the trailer's own `X` axis through `axle`, never
   * slides sideways, so its heading turns toward the hitch at the hitch's
   * sideways speed over the coupling's distance ahead of the axle; the heading
   * is integrated from the leader's start, the trailer then aligned behind the
   * hitch, by the engine's integrator (`integrateMotionTrajectory`), so the
   * trailer's path depends only on the leader's and its own start. A
   * four-wheeled wagon is two such links: its pole and front axle turn about
   * the front axle's pivot, trailing the hitch, and its body trails the pivot
   * on its rear axle, the front axle's articulation set to the two links'
   * difference. The ride publishes the leader's plan and instants, and at each
   * second the leader's trajectory state with the trailer's placement. The lines
   * given in `lines` run between the two: at every second each of their points
   * is found on the leader's model as the leader's ride poses and places it, or
   * on the trailer's as this ride does, so a trace or a driving line stays on
   * both at once, whatever either does.
   *
   * @param leader The leader's ride.
   * @param hitch The leader's contact the trailer is hitched to.
   * @param trailer The trailer at rest.
   * @param coupling The trailer's contact held on the hitch. It must lie ahead
   *   along +Z, except that declared single-axle support can tow a rear contact
   *   in reverse.
   * @param options Support is producer-read axle geometry: a single axle
   *   permits body pitch, and fixedGround keeps two axles grounded with an
   *   optional drawbar hinge. Without it only an unchanged level coupling
   *   height is supported. Existing axle/front declarations must agree with
   *   supplied support; pose supplies current articulations and lines supplies
   *   inter-model spans. ground, with single-axle support, seats the wheels on
   *   the authored plane under the axle instead of the leader's trajectory datum.
   *   An optional `type` names the mode, and the option types admit only the
   *   support and ground that mode reads.
   * @returns The trailer's ride or findings about its support, hitch, coupling,
   *   line contacts or steering limits.
   */
  export function towed<
    LeaderId extends string,
    LeaderDimension extends string,
    Id extends string,
    Dimension extends string,
  >(
    leader: IRide<LeaderId, LeaderDimension>,
    hitch: LeaderId,
    trailer: AutoMovieArchetype<Id, Dimension>,
    coupling: Id,
    options: ITowedOptions<Id, Dimension> | undefined = undefined,
  ): IAutoMovieResult<ITowedWithLeader<LeaderId, LeaderDimension, Id, Dimension>, IAutoMovieArchetypeError, ITowedWithLeader<LeaderId, LeaderDimension, Id, Dimension> | null> {
    const prepared = prepareArchetypeOperation(() => towedRideArchetype<LeaderId, LeaderDimension, Id, Dimension>(
      leader,
      hitch,
      trailer,
      coupling,
      options,
    ));
    return prepared.success ? prepared.value : prepared;
  }

  /** One element of `instants` of `IRide`. */
  export interface IRideInstant {
    /** The instant's second on the ride's clock. */
    time: number;

    /** The instant's name, from the trajectory or the support. */
    label: string;
  }

  /** One element of the `instants` argument of `along`. */
  export interface IAlongInstant {
    /** The added instant's second on the ride's clock. */
    time: number;

    /** The added instant's name, such as a crank's top dead centre. */
    label: string;
  }

  /** One element of `instants` of the `options` argument of `articulated`. */
  export interface IArticulatedOptionsInstant {
    /** The added instant's second on the ride's clock. */
    time: number;

    /** The added instant's name. */
    label: string;
  }

  /** The `options` argument of `articulated`. */
  export interface IArticulatedOptions {
    /** Instants the support adds to the trajectory's; none when absent. */
    instants?: readonly IArticulatedOptionsInstant[];

    /**
     * The model's root placement at a trajectory state and second; the trajectory
     * state's own placement when absent.
     */
    placement?: (
      state: AutoMovieArchetypeTrajectory.IState,
      t: number,
    ) => IAutoMovieTransform;
  }

  // The edits apply to every support mode, so they join the tagged options by intersection.
  /** The pose and line options of `towed`, admitted by every support mode. */
  interface ITowedEdits<Id extends string, Dimension extends string> {
    /**
     * The trailer with its current articulations at a trajectory state of the
     * leader; the trailer at rest when absent. The tow's own steering and
     * drawbar travels are applied on top.
     */
    pose?: (
      state: AutoMovieArchetypeTrajectory.IState,
    ) => AutoMovieArchetype<Id, Dimension>;

    /**
     * Lines strung between the leader and the trailer, such as driving lines,
     * each placed at every second on both models; none when absent.
     */
    lines?: readonly ILine[];
  }
}
