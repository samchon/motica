import {
  AutoMovieEngineConvexFracture,
  AutoMovieEngineMotionBallistic,
  AutoMovieEnginePhysicalProjectile,
  AutoMovieEnginePhysicalProp,
  AutoMovieEngineWind,
} from "@automovie/engine";
import type {
  IAutoMovieEntity,
  IAutoMovieMotionEntityPlan,
  IAutoMovieMotionHumanBilliards,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanBowling,
  IAutoMovieMotionHumanPrecisionDeck,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanSheath,
  IAutoMovieMotionHumanWaterPolo,
  IAutoMovieMotionProp,
  IAutoMoviePhysicalCoupledTargetError,
  IAutoMoviePhysicalSimulation,
  IAutoMoviePhysicalSimulationError,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieTrajectoryIntegrationError,
  IAutoMovieVector3,
  IAutoMovieWind,
} from "@automovie/interface";

import { articulate as articulateImplementation } from "../internal/entity-interaction/prop-motion/articulate";
import { bake as bakeImplementation } from "../internal/entity-interaction/prop-motion/bake";
import { flutter as flutterImplementation } from "../internal/entity-interaction/prop-motion/flutter";
import { flutterInWind as flutterInWindImplementation } from "../internal/entity-interaction/prop-motion/flutterInWind";
import { fracture as fractureImplementation } from "../internal/entity-interaction/prop-motion/fracture";
import { fractureFall as fractureFallImplementation } from "../internal/entity-interaction/prop-motion/fractureFall";
import { fractureSeparate as fractureSeparateImplementation } from "../internal/entity-interaction/prop-motion/fractureSeparate";
import { fractureSettle as fractureSettleImplementation } from "../internal/entity-interaction/prop-motion/fractureSettle";
import { goals as goalsImplementation } from "../internal/entity-interaction/prop-motion/goals";
import { hang as hangImplementation } from "../internal/entity-interaction/prop-motion/hang";
import { pocketed as pocketedImplementation } from "../internal/entity-interaction/prop-motion/pocketed";
import { roll as rollImplementation } from "../internal/entity-interaction/prop-motion/roll";
import { sheathe as sheatheImplementation } from "../internal/entity-interaction/prop-motion/sheathe";
import { slide as slideImplementation } from "../internal/entity-interaction/prop-motion/slide";
import { spinDown as spinDownImplementation } from "../internal/entity-interaction/prop-motion/spinDown";
import { toppled as toppledImplementation } from "../internal/entity-interaction/prop-motion/toppled";
import { vegetation as vegetationImplementation } from "../internal/entity-interaction/prop-motion/vegetation";
import { vegetationPose as vegetationPoseImplementation } from "../internal/entity-interaction/prop-motion/vegetationPose";
import { vegetationSiblingPose as vegetationSiblingPoseImplementation } from "../internal/entity-interaction/prop-motion/vegetationSiblingPose";

/**
 * Prop laws: an entity's own joint movements, such as a door on its closer or
 * a cannon's recoiling barrel, as the entity's pose over film seconds.
 *
 * Each move is a closed profile of `AutoMovieEngineMotionProfile`:
 * minimum-jerk for a hand-moved part (Flash and Hogan 1985), trapezoid or
 * jerk-limited for a driven part, a critically damped closer, or an exact
 * pendulum at any amplitude by the Jacobi elliptic functions.
 */
export namespace AutoMovieMotionProp {
  /** A rigid entity and the physical inputs for moving its root. */
  export interface IRootMotion<Link extends string, Motion> {
    /** The displayed prop, placed by the physical plan's root frame. */
    entity: IAutoMovieEntity<Link>;

    /** The selected kernel's inputs on the film clock. */
    motion: Motion;
  }

  /** A placed prop plan or the physical kernel's original refusal. */
  export type IRootResult<Link extends string, Cause extends string = AutoMovieEnginePhysicalProp.RefusalKind> =
    IAutoMovieResult<IAutoMovieMotionEntityPlan<Link> | null, IAutoMovieMotionProp.IError<Cause>>;

  /** A realized replacement, or available shard motion with the findings to repair. */
  export type IFractureResult<T, Cause extends string> =
    IAutoMovieResult<T | null, IAutoMovieMotionProp.IError<Cause>>;

  /** Failed capture, release, or floor contact in a prepared fracture. */
  export type FractureFallCause = "source" | "floor" | "span"
    | AutoMovieEngineMotionBallistic.FlightLegRefusal
    | AutoMovieEnginePhysicalProjectile.PlaneContactRefusal;

  /**
   * A convex prop hull and the sites that partition it in model metres.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Both inputs use the source entity's model origin and metre scale.
   * @evidence contracts/development/design.md#principled-representation The Engine admits positive-volume hulls and distinct sites in their closed interior.
   * @evidence contracts/development/design.md#minimal-and-owned-surface The two arrays are the existing convex fracture kernel's geometry inputs.
   */
  export interface IFractureGeometry {
    /** Points defining the closed convex source hull. */
    corners: readonly IAutoMovieVector3[];

    /** At least two distinct sites inside or on the hull, in piece order. */
    sites: readonly IAutoMovieVector3[];
  }

  /**
   * A rigid source, the authored film cue and its model-space partition.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The prepared source supplies the model placement at the authored film cue.
   * @evidence contracts/development/design.md#principled-representation Preparation checks one fixed root and an in-range cue before partitioning.
   * @evidence contracts/development/design.md#minimal-and-owned-surface The public entity plan supplies the pose and its clock without a separate carrier callback.
   */
  export interface IFracture<Link extends string> {
    /** The placed prop's existing entity plan, with one fixed root link. */
    source: IAutoMovieMotionEntityPlan<Link>;

    /** The fracture cue in film seconds, within the source plan. */
    time: number;

    /** The source geometry in its model frame. */
    geometry: IFractureGeometry;
  }

  /**
   * Rigid shard meshes under one frozen world placement.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Local piece meshes share the source's cue-time world frame.
   * @evidence contracts/development/design.md#principled-representation Engine shards retain the corresponding site ordinal and stay in the convex hull frame.
   * @evidence contracts/development/design.md#minimal-and-owned-surface One placement suffices because all shards use the same model frame.
   */
  export interface IFracturePlacement {
    /** The world placement captured from the source at the fracture cue. */
    readonly frame: IAutoMovieRigidTransform;

    /** The closed piece meshes in the shared model frame, in site order. */
    readonly shards: readonly AutoMovieEngineConvexFracture.IShard[];
  }

  /**
   * An authored replacement read on the film clock.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The authored cue belongs to the pieces, which hold their placement thereafter.
   * @evidence contracts/development/design.md#principled-representation The nullable sample lets the caller retain the intact source until the cue.
   * @evidence contracts/development/design.md#minimal-and-owned-surface The cue uses the existing entity instant and the sample adds only the replacement geometry and its placement.
   */
  export interface IFracturePlan {
    /** The `fracture` cue in film seconds. */
    readonly instant: Readonly<IAutoMovieMotionEntityPlan.IInstant>;

    /** Read the held replacement at or after `instant`, or null before. */
    at(t: number): IFracturePlacement | null;
  }

  /**
   * A prepared fracture released from rest above a level floor.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Uses a film-second end and world-metre floor height.
   * @evidence contracts/development/design.md#principled-representation Preparation requires a placed source and a forward finite span. Each command admits only the floor contacts it can display.
   * @evidence contracts/development/design.md#minimal-and-owned-surface The prepared fracture supplies the cue and geometry. Gravity and orientation need no separate input.
   */
  export interface IFractureFall {
    /** The captured pieces and their pose at the fracture cue. */
    source: IFracturePlan;

    /** The closing film second of the requested span, after the cue. */
    end: number;

    /** Height of the level floor in world metres. */
    floor: number;
  }

  /**
   * The unchanged local shards at their falling world pose and velocity.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The one world-space rate accompanies the common rigid placement.
   * @evidence contracts/development/design.md#principled-representation Fixed attitude and common translation preserve the captured local shard frame.
   * @evidence contracts/development/design.md#minimal-and-owned-surface The placement reuses the existing frame and mesh record and adds one rate.
   */
  export interface IFractureFallPlacement extends IFracturePlacement {
    /** Shared translation rate in world metres per second. */
    readonly velocity: IAutoMovieVector3;
  }

  /**
   * The film-readable fall of an already partitioned prop.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The endpoints and read use film seconds. Before release there is no replacement.
   * @evidence contracts/development/design.md#principled-representation The closing instant retains its incoming rate. Later reads hold the closing pose at rest.
   * @evidence contracts/development/design.md#minimal-and-owned-surface One interval and one sample place all the existing shards.
   */
  export interface IFractureFallPlan {
    /** The fracture and release cue on the film clock. */
    readonly instant: Readonly<IAutoMovieMotionEntityPlan.IInstant>;

    /** The last flight sample, including its incoming velocity. */
    readonly end: number;

    /** Null before the cue. After `end`, hold the last pose at rest. */
    at(t: number): IFractureFallPlacement | null;
  }

  /** A prepared fracture and the authored horizontal rate of each piece. */
  export interface IFractureSeparation extends IFractureFall {
    /** World X and Z rates in metres per second, in fracture site order. */
    readonly velocities: readonly Readonly<
      Pick<IAutoMovieVector3, "x" | "z">
    >[];
  }

  /** An unchanged local shard at its own world pose and velocity. */
  export interface IFracturePiecePlacement extends Pick<
    IFractureFallPlacement,
    "frame" | "velocity"
  > {
    /** The local mesh and its original site ordinal. */
    readonly shard: AutoMovieEngineConvexFracture.IShard;
  }

  /** A film reader for the separate trajectories of the staged pieces. */
  export interface IFractureSeparationPlan extends Pick<
    IFractureFallPlan,
    "instant" | "end"
  > {
    /** Read the pieces in site order, or null before the cue. */
    at(t: number): readonly IFracturePiecePlacement[] | null;
  }

  /** Film timing and piece poses for an inelastic drop onto a level floor. */
  export interface IFractureSettlePlan extends Pick<
    IFractureSeparationPlan,
    "instant" | "at"
  > {
    /** The closing film second of the requested span. */
    readonly end: number;

    /** Each piece's first floor-contact cue, in fracture site order. */
    readonly contacts: readonly Readonly<IAutoMovieMotionEntityPlan.IInstant>[];
  }

  /**
   * Replace a convex set prop with its prepared pieces at a film cue.
   *
   * Supply the hull in the entity's model frame. The pieces appear at the
   * source's displayed placement at `time` and keep that world placement.
   * Keep the intact prop visible while the replacement reader returns null.
   *
   * @param props The rigid entity plan, the cue and the ordered local sites.
   * @returns The placed replacement or a typed cue, entity or geometry refusal.
   * @see AutoMovieEngineConvexFracture.partition
   * @evidence contracts/development/common.md#meaningful-documentation The signature and cue document the source frame, time and intact boundary.
   * @evidence contracts/development/implementation.md#principled-implementation The Engine partitions the convex hull in model metres; its site order and pieces are unchanged by one rigid world transform.
   * @evidence contracts/development/implementation.md#efficient-algorithms Preparation partitions once and samples the source once. The time reader only selects the captured replacement.
   */
  export function fracture<Link extends string>(
    props: IFracture<Link>,
  ): ReturnType<typeof fractureImplementation<Link>> {
    return fractureImplementation<Link>(props);
  }

  /**
   * Drop the staged pieces vertically from the fracture cue.
   *
   * All pieces start at the displayed fracture pose, from rest, with their
   * rotations fixed. They share the same displacement under standard gravity,
   * so their local arrangement stays fixed. The lowest rotated vertex must
   * clear the level floor from release until `end`. It may touch the floor
   * at `end`; any further descent or response needs its own action.
   *
   * @param props The prepared fracture, the film-second end and the floor height.
   * @returns The fall reader or a typed source, span, floor or Engine refusal.
   * @see AutoMovieEngineMotionBallistic.prepareFlight
   * @see AutoMovieEnginePhysicalProjectile.firstPlaneContact
   * @evidence contracts/development/common.md#meaningful-documentation Names the film clock, from-rest release, fixed orientation, floor and endpoint behavior.
   * @evidence contracts/development/implementation.md#principled-implementation Common vertical translation preserves geometry and its lowest rotated offset. The Engine's half-open plane query certifies the interval.
   * @evidence contracts/development/implementation.md#efficient-algorithms Preparation reads one capture, reduces its vertices once and prepares one leg; sampling only reads that leg and returns shared meshes.
   */
  export function fractureFall(
    props: IFractureFall,
  ): IFractureResult<IFractureFallPlan, FractureFallCause> {
    return fractureFallImplementation(props);
  }

  /**
   * Send the staged pieces along separately authored horizontal paths.
   *
   * Each piece starts at the captured fracture pose with its own horizontal
   * rate and zero vertical rate. Standard gravity acts with fixed attitudes
   * through `end`. The level floor must stay clear until then. Read the
   * incoming rates at `end` and the held poses afterward. Choose outgoing
   * rates that separate the pieces. The floor is the sole collider checked.
   *
   * @param props The prepared fracture, the film span, floor and world rates.
   * @returns The piece trajectories or a typed source, span, floor, rate count or Engine refusal.
   * @see AutoMovieEngineMotionBallistic.prepareFlight
   * @see AutoMovieEnginePhysicalProjectile.firstPlaneContact
   */
  export function fractureSeparate(
    props: IFractureSeparation,
  ): IFractureResult<IFractureSeparationPlan, FractureFallCause | "velocity-count"> {
    return fractureSeparateImplementation(props);
  }

  /**
   * Drop the staged pieces from rest and hold each one at its floor contact.
   *
   * The pieces fall vertically under standard gravity with fixed attitudes.
   * Each comes to rest at the first contact of its lowest vertex with the
   * level floor, including a touch at release or at the closing second.
   * Preparation refuses a piece that begins through the floor or has not
   * reached it by `end`. The floor is the sole collider.
   *
   * @param props The prepared fracture, closing film second and floor height.
   * @returns The piece trajectories and their contact cues, or a typed refusal.
   * @see AutoMovieEngineMotionBallistic.prepareFlight
   * @see AutoMovieEnginePhysicalProjectile.firstPlaneContact
   */
  export function fractureSettle(
    props: IFractureFall,
  ): IFractureResult<IFractureSettlePlan, FractureFallCause> {
    return fractureSettleImplementation(props);
  }

  /**
   * Stage a rolling ball, barrel or wheel over its declared support.
   *
   * The prop origin is at the roll centre. The physical plan supplies any
   * `rolling` and `rest` cues and holds the final pose after its end.
   *
   * @param props The entity and the centre, surface and release inputs.
   * @returns The entity plan or the unchanged support or roll refusal.
   * @see AutoMovieEnginePhysicalProp.roll
   */
  export function roll<Link extends string>(
    props: IRootMotion<Link, AutoMovieEnginePhysicalProp.IRoll>,
  ): IAutoMovieResult<
    IAutoMovieMotionEntityPlan<Link> | null,
    IAutoMovieMotionProp.IError<AutoMovieEnginePhysicalProp.RefusalKind> | IAutoMovieTrajectoryIntegrationError
  > {
    return rollImplementation<Link>(props);
  }

  /**
   * Stage a released prop sliding along a plane with its orientation held.
   *
   * The movement publishes `rest` if the prop comes to a permanent stop.
   * The plan keeps that endpoint, including when it falls outside the
   * requested slide window.
   *
   * @param props The entity and the release frame, velocity and surface.
   * @returns The entity plan or the unchanged slide refusal.
   * @see AutoMovieEnginePhysicalProp.slide
   */
  export function slide<Link extends string>(
    props: IRootMotion<Link, AutoMovieEnginePhysicalProp.ISlide>,
  ): IRootResult<Link> {
    return slideImplementation<Link>(props);
  }

  /**
   * Stage a coin or disc precessing on its rim.
   *
   * Place the prop's centre at its rig origin and align its disc axis with
   * local +Y. The physical plan publishes `flat` when the disc settles.
   *
   * @param props The entity and its disc, tilt and support inputs.
   * @returns The entity plan or the unchanged spin-down refusal.
   * @see AutoMovieEnginePhysicalProp.spinDown
   */
  export function spinDown<Link extends string>(
    props: IRootMotion<Link, AutoMovieEnginePhysicalProp.ISpinDown>,
  ): IRootResult<Link> {
    return spinDownImplementation<Link>(props);
  }

  /**
   * Stage a leaf, card or sheet of paper falling from a release frame.
   *
   * Align the chord with local +X and the span with +Z. The generated
   * `landing` cue marks the first ground contact and the end of the descent.
   *
   * @param props The entity and the plate, release and air inputs.
   * @returns The entity plan or the unchanged flutter refusal.
   * @see AutoMovieEnginePhysicalProp.flutter
   */
  export function flutter<Link extends string>(
    props: IRootMotion<Link, AutoMovieEnginePhysicalProp.IFlutter>,
  ): IRootResult<Link> {
    return flutterImplementation<Link>(props);
  }

  /** A falling plate-shaped prop in the shot's authored wind. */
  export interface IWindFlutter<Link extends string> extends IRootMotion<
    Link,
    Omit<AutoMovieEnginePhysicalProp.IFlutter, "wind">
  > {
    /** The world wind, with optional shear and seeded gusts. */
    wind: IAutoMovieWind;
  }

  /**
   * Stage a falling leaf, card or sheet in the shot's wind field.
   *
   * Prepare the wind once and use its world position and film-second reader
   * throughout the fall. The displayed plan retains the fall's `landing` cue.
   *
   * @param props The entity, plate and release, and the shot's wind.
   * @returns The plan or the original wind or fall refusal.
   * @see AutoMovieEngineWind.prepare
   * @see flutter
   */
  export function flutterInWind<Link extends string>(
    props: IWindFlutter<Link>,
  ): IRootResult<Link, AutoMovieEnginePhysicalProp.RefusalKind | AutoMovieEngineWind.RefusalKind> {
    return flutterInWindImplementation<Link>(props);
  }

  /** One branch placed in the wind on the film clock. */
  export interface IVegetation {
    /** The branch's world placement and material. */
    branch: AutoMovieEngineWind.IBranch;

    /** The mean wind and any shear or seeded gusts for the shot. */
    wind: IAutoMovieWind;
  }

  /**
   * Stage a branch, stalk or blade of grass bending in the shot's wind.
   *
   * Read the result in film seconds. It supplies the world bend axis,
   * the tip offset in metres and the local turn in degrees at any fraction
   * of the branch length. Reuse the wind seed for adjoining shots.
   *
   * @param props The placed branch and the shot's wind.
   * @returns The prepared bend or the original wind or branch refusal.
   * @see AutoMovieEngineWind.prepare
   * @see AutoMovieEngineWind.sway
   */
  export function vegetation(
    props: IVegetation,
  ): ReturnType<typeof AutoMovieEngineWind.sway> {
    return vegetationImplementation(props);
  }

  /**
   * The beam properties and rig link of a rigid branch growing along link +X,
   * the way an archetype's hinge frame lays its moving part; a lowered hinge
   * turns about the link's +Y.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the local direction and the link's ownership of the beam's rest frame.
   * @evidence contracts/development/design.md#principled-representation A rig link identifies the hinge and its world rest frame. The Engine admits the remaining beam properties.
   * @evidence contracts/development/design.md#minimal-and-owned-surface Reuses the Engine beam properties without separately authoring the rig's origin or direction.
   */
  export interface IVegetationHinge<Link extends string> {
    /** The uncoupled branch hinge, with no interlock. */
    link: Link;

    /** Beam properties. Rest placement and direction come from the link. */
    branch: Omit<AutoMovieEngineWind.IBranch, "base" | "direction">;
  }

  /**
   * A placed entity with one hinge carrying a branch along the link's +X.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the fixed placement, branch material and the film window in seconds.
   * @evidence contracts/development/design.md#principled-representation The posed hinge supplies the beam's rest origin and direction.
   * @evidence contracts/development/design.md#minimal-and-owned-surface Derives world placement from the rig without a separate branch transform.
   */
  export interface IVegetationPose<
    Link extends string,
  > extends IVegetationHinge<Link> {
    /** The entity, with all other joints fixed. */
    entity: IAutoMovieEntity<Link>;

    /** The entity's fixed world placement. */
    placement: IAutoMovieRigidTransform;

    /** The shot's wind, sampled at the branch's rest midpoint. */
    wind: IAutoMovieWind;

    /** Start of the bend on the film clock. */
    start: number;

    /** End of the bend on the film clock. */
    end: number;
  }

  /**
   * Pose a rigid branch link using the prepared bend's tip direction.
   *
   * The hinge has to align with either direction of the world bend axis
   * with a transverse component on the bending axis. The root holds its supplied frame.
   * The plan holds the first and last joint values outside the film window.
   * The link shows the tip tangent as a rotation about the branch's fixed
   * base. Use {@link vegetation} for the beam's curved tip displacement.
   *
   * @param props The fixed entity placement, one hinge, material, wind and window.
   * @returns The articulated plan or a refusal for its clock, hinge, branch or wind.
   * @throws {RangeError} If the entity rig or its rigid placement is malformed.
   * @see AutoMovieEngineWind.sway
   * @mechanics delegated
   * @evidence contracts/development/common.md#meaningful-documentation Names the angular fit, fixed root, boundary ownership and the rigid link's tip-tangent representation.
   * @evidence contracts/development/implementation.md#principled-implementation Projects the free beam tangent into the admitted hinge's plane of rotation.
   * @evidence contracts/development/implementation.md#efficient-algorithms Binds the rest frame, axis projection, wind response and held ends once.
   */
  export function vegetationPose<Link extends string>(
    props: IVegetationPose<Link>,
  ): IRootResult<Link, AutoMovieEngineWind.RefusalKind | "hinge" | "clock"> {
    return vegetationPoseImplementation<Link>(props);
  }

  /**
   * A fixed entity with two or more independent branches on one film window.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the shared wind, world placement and film window, and the required common parent.
   * @evidence contracts/development/design.md#principled-representation The tuple requires two or more requests. Preparation verifies distinct hinges with one parent and fixed remaining joints.
   * @evidence contracts/development/design.md#minimal-and-owned-surface Reuses the single-branch geometry, wind, placement and clock contracts.
   */
  export interface IVegetationSiblingPose<
    Link extends string,
  > extends Omit<IVegetationPose<Link>, "link" | "branch"> {
    /** Distinct hinges of the same fixed parent. All other joints are fixed. */
    branches: readonly [
      IVegetationHinge<Link>,
      IVegetationHinge<Link>,
      ...IVegetationHinge<Link>[],
    ];
  }

  /**
   * Pose sibling branch hinges in one fixed entity and one shot wind field.
   *
   * Each hinge follows the beam's tip tangent at its own world rest placement.
   * All joint travels share the film clock and hold their boundary values
   * outside it. The link-addressed channels follow Godot 7c97c297,
   * `scene/resources/animation.cpp`, `Animation::track_set_path`.
   *
   * @param props The fixed placement, sibling hinges, wind and film window.
   * @returns The articulated plan or a refusal for its clock, wind, beam,
   *   duplicate link, different parent or inadmissible hinge.
   * @throws {RangeError} If the entity rig or its rigid placement is malformed.
   * @see vegetationPose
   * @mechanics delegated
   * @evidence contracts/development/common.md#meaningful-documentation Specifies independent link travels, their shared clock and held endpoints.
   * @evidence contracts/development/implementation.md#principled-implementation Requires sibling hinges on a fixed parent and applies each branch's signed world-wind response through its own joint.
   * @evidence contracts/development/implementation.md#efficient-algorithms Reads the required rest frames together and binds every branch to the same prepared wind field.
   */
  export function vegetationSiblingPose<Link extends string>(
    props: IVegetationSiblingPose<Link>,
  ): IRootResult<Link, AutoMovieEngineWind.RefusalKind | "hinge" | "clock" | "duplicate" | "non-sibling"> {
    return vegetationSiblingPoseImplementation<Link>(props);
  }

  /**
   * Plan an entity's own joint movements.
   *
   * A link's value is its latest-begun track's profile at the second, with ties
   * going to the last authored track. It holds the first track's first value
   * before any track begins. A link with no track is absent from the pose. Each
   * pendulum track publishes a `swing:<link>` cycle at its exact period. A
   * track's `launch` value is published as `launch:<link>` at the first second
   * the profile reaches it: within its move, or within its first half swing for
   * a pendulum. The plan runs from the earliest track's start to the latest's
   * end, infinite when a closer or pendulum never settles.
   *
   * @param props The entity, its placement and its tracks. Before planning, the
   *   rig admits every pose the tracks reach: no joint past its limit, no
   *   interlocked joint off its rest while the joint that holds it lies outside
   *   its free range (a door hinged open while its bolt is out), no coupled
   *   joint driven but through a reversible coupling. A door is opened by first
   *   turning its key and then swinging its leaf, each on its own track.
   * @returns The plan, or a refusal: no track, a link the rig lacks or that is
   *   not a revolute, continuous or prismatic joint, a track that begins before
   *   the track of its link before it ends, one that does not begin at the
   *   value that track ends at, or a pose the rig refuses, at its second.
   * @throws {Error} As `AutoMovieEngineMotionProfile.prepare` refuses a
   *   profile's own figures.
   */
  export function articulate<Link extends string>(
    props: IAutoMovieMotionProp.IArticulateProps<Link>,
  ): IAutoMovieMotionProp.IArticulateResult<Link> {
    return articulateImplementation<Link>(props);
  }

  /**
   * Bake a released ball on its playing surface and what it does to loose
   * targets: a bowling ball on the lane and its pins, a cue ball and its object
   * balls, a putt on the green.
   *
   * Use it after the performer's release, with the ball's displayed pose and
   * velocity, and show the props from the returned cache with its film second
   * offset. For a flight that meets nothing, use the performance's launch.
   *
   * The bodies are one rigid simulation at 120 Hz, so contact order and target
   * motion follow the profiles and materials given. Skill and seed change
   * nothing.
   *
   * @param input The release, the fixed surface, the placed targets and the
   *   simulated extent.
   * @returns The replay of every body and the first target the ball strikes, if
   *   any.
   * @returns The deck playback, or completed frames and the physical findings.
   */
  export function bake(
    input: IAutoMovieMotionHumanPrecisionDeck,
  ): Promise<IAutoMovieResult<
    IAutoMovieMotionHumanPrecisionDeck.IResult,
    IAutoMoviePhysicalCoupledTargetError | IAutoMoviePhysicalSimulationError,
    IAutoMoviePhysicalSimulation.IPrefix | null
  >> {
    return bakeImplementation(input);
  }

  /**
   * Read the pins a baked delivery leaves down: the bowling score of one ball.
   *
   * A pin is down when its axis leans past the angle at which its centre of
   * mass passes over the rim of its base at the cache's end; one moved but
   * standing is not (USBC). Use {@link pocketed} for balls dropped. Skill and
   * seed change nothing.
   *
   * @param props The placed pins, each upright on its base with +Y along its
   *   axis, and the baked deck.
   * @returns The ids of the pins down in rack order, with any findings about
   *   pins whose support hull or baked track could not be read.
   */
  export function toppled(
    props: IAutoMovieMotionHumanBowling.IReadPinfall,
  ): ReturnType<typeof toppledImplementation> {
    return toppledImplementation(props);
  }

  /**
   * Read the balls a baked shot drops into a pocket or a cup.
   *
   * A ball is credited at the first cache frame where the whole of it is below
   * the bed, to the mouth whose reach holds it then; one that falls elsewhere
   * left the table and is not credited. Use {@link toppled} for pins. Skill and
   * seed change nothing.
   *
   * @param props The balls, each one rigid sphere about its centre of mass, the
   *   mouths at bed height and the baked shot.
   * @returns The credited balls in drop order and any findings about the sphere,
   *   mouths or baked track needed to read the rest of the shot.
   */
  export function pocketed(
    props: IAutoMovieMotionHumanBilliards.IReadPocketed,
  ): ReturnType<typeof pocketedImplementation> {
    return pocketedImplementation(props);
  }

  /**
   * Read the direct goals one ball scores in a placed film.
   *
   * The fixed goal's `mouth` aperture is level, its origin on the sill and its
   * +Z toward the field. A drag-free spherical flight scores when it comes from
   * the field and the whole sphere passes inside the mouth before the flight
   * ends, is caught or is thrown again. Skill and seed change nothing.
   *
   * @param props The film, the ball and the fixed goal.
   * @returns The goals in flight order, each at the second the ball clears the
   *   plane.
   * @throws {Error} `affordance` on `goal` for a movable
   *   goal or a mouth without positive dimensions or a level frame: fix the goal
   *   with its mouth facing the field.
   */
  export function goals(
    props: IAutoMovieMotionHumanWaterPolo.IGoal,
  ): ReturnType<typeof goalsImplementation> {
    return goalsImplementation(props);
  }

  /**
   * Seat a blade in a carrier and derive the line it is drawn and returned
   * along: a sword in its scabbard, a knife in its sheath.
   *
   * Use it to stage the two props, then draw and return the blade along the
   * carrier's own slider. The carrier may be worn or placed, upright or canted.
   * Use {@link hang} for where a worn carrier hangs.
   *
   * The seat is the mouth turned so the blade's +Y runs in; the entry lies out
   * along the mouth's +Y by the blade's reach and `clearance`. Skill and seed
   * change nothing.
   *
   * @param carrier The carrier, declaring the mouth.
   * @param blade The free blade, declaring its tip on its own +Y and its handle.
   * @param params The affordance ids and the drawn clearance, metres.
   * @returns The carrier with the seat, entry, slider and guide, the blade
   *   mounted on the seat, and the staged ids.
   * Refuse `affordance` on `mouth`, `tip` or
   *   `handle` a prop lacks, or a tip off the blade's +Y: name one it has.
   *   `parameter` on `clearance` that is not positive, and on `blade` for one
   *   already worn, mounted, moving or fixed: give a free blade.
   */
  export function sheathe(
    carrier: IAutoMovieMotionHumanProp,
    blade: IAutoMovieMotionHumanProp,
    params: IAutoMovieMotionHumanSheath.IParams,
  ): IAutoMovieResult<IAutoMovieMotionHumanSheath.IStaging, IAutoMovieMotionError, null> {
    return sheatheImplementation(carrier, blade, params);
  }

  /**
   * Where a carrier hangs at its wearer's hip, read from that wearer's own
   * body, so one authored hang fits a narrow and a broad pelvis alike.
   *
   * The mouth stands on the belt line, out to the side turned ahead, beyond the
   * pelvis's colliders by the room. Use the result as the prop's `worn` frame.
   * Skill and seed change nothing. No refusal.
   *
   * @param body The wearer.
   * @param hang The hip, the belt line, the direction, the room, the carrier's
   *   mouth and its turn.
   * @returns The carrier's frame in the hips' posed frame.
   */
  export function hang(
    body: Pick<IAutoMovieMotionHumanBody, "profile">,
    hang: IAutoMovieMotionHumanSheath.IHang,
  ): IAutoMovieRigidTransform {
    return hangImplementation(body, hang);
  }
}
