import type {
  AutoMovieEngineMotionPath,
  AutoMovieEngineMotionProfile,
  IAutoMovieEngineMotionChainAlong,
  IAutoMovieEngineKernelError,
} from "@automovie/engine";
import type {
  IAutoMovieEntity,
  IAutoMovieMotionEntityPlan,
  IAutoMovieMotionPose,
  IAutoMovieResult,
  IAutoMovieMotionProfileJerkLimited,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import {
  cableCar as cableCarImplementation,
  train as trainImplementation,
  tram as tramImplementation,
} from "../internal/nonhuman-transport/rail";

/** Rail and cable vehicles indexed by distance along a fixed world path. */
export namespace AutoMovieMotionRail {
  /** An authored path and a rest-to-rest trip along it. */
  export interface ITrip {
    /** Prepared world track, including its cant, if any. */
    path: AutoMovieEngineMotionPath.IPrepared;

    /** The leading point's arc distances in metres and its travel limits. */
    run: Omit<IAutoMovieMotionProfileJerkLimited, "type">;
  }

  /** One rail vehicle's body and its occupied span along the track. */
  export interface ICar<Link extends string> {
    /** The entity whose root takes this car's frame. */
    entity: IAutoMovieEntity<Link>;

    /** Track distance between the leading and trailing reference points, metres. */
    length: number;

    /** Track distance behind this car before the next one begins, metres. */
    gap?: number;

    /** The entity's root in the leading frame. Omit for a leading-point origin. */
    mount?: IAutoMovieRigidTransform;
  }

  /** A train's track, motion and consist ordered from head to tail. */
  export interface ITrain<Link extends string> extends ITrip {
    /** The cars, from the lead vehicle to the last one. */
    cars: readonly ICar<Link>[];
  }

  /** A train's poses on one clock, read together in consist order. */
  export interface IConsist<
    Link extends string,
  > extends Pick<IAutoMovieMotionEntityPlan<Link>, "start" | "end" | "instants"> {
    /** The cars, ordered exactly as in the call to `train`. */
    entities: readonly IAutoMovieEntity<Link>[];

    /** The cars' poses at a film second, with endpoint poses held outside. */
    at(t: number): IAutoMovieMotionPose<Link>[];
  }

  /** A tram trip for one vehicle spanning two track reference points. */
  export interface ITram<Link extends string> extends ITrip {
    /** The tram car. Its trailing gap has no effect. */
    car: ICar<Link>;
  }

  /** One cable car following a guide point along its cable. */
  export interface ICableCar<Link extends string> extends ITrip {
    /** The carriage and its authored suspension rig. */
    entity: IAutoMovieEntity<Link>;

    /** The entity's root in the cable frame, with +Z along the cable. */
    mount?: IAutoMovieRigidTransform;
  }

  /** A train or tram trip outside its track, or a refused consist geometry. */
  export type IRailResult<T> = IAutoMovieResult<
    T,
    IAutoMovieEngineKernelError<IAutoMovieEngineMotionChainAlong.RefusalKind | AutoMovieEngineMotionProfile.ProfileRefusal | "head">,
    null
  >;

  /**
   * Run a train or an articulated tram along a prepared track.
   *
   * The first car's leading point follows `run`. Each following car keeps
   * its authored arc distance behind it. The car's forward axis joins its
   * two track reference points. Its local `mount` locates the actual model
   * origin. Closed tracks wrap in either direction. The plan publishes
   * `depart` and `arrive`.
   *
   * Uses the path and chain kernels based on Godot `7c97c29`,
   * `scene/3d/path_3d.cpp` and `scene/3d/spline_ik_3d.cpp`.
   *
   * @param props The cars, track and head travel in metres.
   * @returns The consist plan, or a refusal for invalid consist spans, or
   *   for either end of the run falling outside `[consist length, path length]`
   *   on an open track. The chain reader throws if a car's reference points
   *   coincide at a sampled second.
   */
  export function train<Link extends string>(
    props: ITrain<Link>,
  ): IRailResult<IConsist<Link>> {
    return trainImplementation<Link>(props);
  }

  /**
   * Run a single tram car between two positions along its track.
   *
   * The car follows its leading and trailing track points with the same
   * reference-frame convention and track limits as `train`. `depart` and
   * `arrive` can cue doors or boarding against the returned entity plan.
   *
   * @param props The tram, its track and the leading point's travel in metres.
   * @returns The tram plan or the train command's refusal for its one car.
   * @throws {Error} When the profile refuses the travel limits.
   */
  export function tram<Link extends string>(
    props: ITram<Link>,
  ): IRailResult<IAutoMovieMotionEntityPlan<Link>> {
    return tramImplementation<Link>(props);
  }

  /**
   * Drive a cable carriage along its authored cable centreline.
   *
   * The guide frame is tangent to the cable. A local mount places the model
   * relative to that frame. The carriage holds at each end and publishes
   * `depart` and `arrive`. The guide frame prescribes attitude throughout.
   *
   * Uses the path constraint based on Jolt `7f019b7`,
   * `Jolt/Physics/Constraints/PathConstraint.cpp`.
   *
   * @param props The carriage, cable and guide-point travel in metres.
   * @returns The carriage plan or a `head` refusal for an endpoint outside an
   *   open cable's arc range `[0, path length]`.
   * @throws {Error} When the profile refuses the travel limits.
   */
  export function cableCar<Link extends string>(
    props: ICableCar<Link>,
  ): ReturnType<typeof cableCarImplementation<Link>> {
    return cableCarImplementation<Link>(props);
  }
}
