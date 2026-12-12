import {
  AutoMovieEngineMotionFlight,
  AutoMovieEngineMotionWing,
  type IAutoMovieEngineKernelError,
} from "@automovie/engine";
import type {
  IAutoMovieConstraintError,
  IAutoMovieEntity,
  IAutoMovieErrorRange,
  IAutoMovieGaitTable,
  IAutoMovieMotionEntityPlan,
  IAutoMovieMotionLegged,
  IAutoMovieResult,
} from "@automovie/interface";

import {
  bindWings as bindWingsImplementation,
  flight as flightImplementation,
  walk as walkImplementation,
} from "../internal/nonhuman-propulsion/bird";

/** Bird actions on an articulated rig and an authored course. */
export namespace AutoMovieMotionBird {
  /** The two planting effectors of the walking rig. */
  export type WalkFoot = "leftFoot" | "rightFoot";

  /** An articulated bird, ground course and its species' measured walks. */
  export interface IWalk<Link extends string>
    extends Omit<
      IAutoMovieMotionLegged.IMove<"walk", WalkFoot, Link, "legs">,
      "cues" | "table" | "transition"
    > {
    /** The height at which the gait rows were measured, in metres. */
    reference: number;

    /** The species' gait data. Walking rows bear for at least half a stride. */
    gait: Omit<IAutoMovieGaitTable.IGait<WalkFoot, "legs">, "change" | "phases">;
  }

  /** An independently driven pair of shoulder hinges. */
  export interface IShoulders<Link extends string> {
    /** Left link whose positive rotation raises the left wing. */
    left: Link;

    /** Right link whose positive rotation raises the right wing. */
    right: Link;
  }

  /** One hinge that folds the outboard wing from its spread rest pose. */
  export interface IFoldHinge<Link extends string> {
    /** A hinge under the corresponding shoulder in the rig. */
    link: Link;

    /** Signed travel from spread to tucked, nonzero and within ±180 degrees. */
    folded: number;
  }

  /** Independently driven fold hinges for intermittent bounding. */
  export interface IFolds<Link extends string> {
    /** Fold of the left wing. */
    left: IFoldHinge<Link>;

    /** Fold of the right wing. */
    right: IFoldHinge<Link>;
  }

  /** Wing modes with a vertical stroke or a held spread pose. */
  export type WingMode = "flap" | "flapBound" | "flapGlide" | "glide" | "soar";

  /** The wing law and its binding to the bird's rig. */
  export interface IWings<
    Link extends string,
  > extends Omit<AutoMovieEngineMotionWing.IProps, "mode"> {
    /** The wing pose to show along the course. */
    mode: WingMode;

    /** Zero travel is the spread pose, with hinge axes oriented per side. */
    shoulders: IShoulders<Link>;

    /** Required for `flapBound`. Other modes use the rig's rest fold. */
    folds?: IFolds<Link>;
  }

  /** An airborne wing motion bound to an entity. */
  export interface IBindWings<Link extends string> {
    /** The bird rig, whose origin follows the course. */
    entity: IAutoMovieEntity<Link>;

    /** Wing dimensions, stroke and rig bindings. */
    wings: IWings<Link>;
  }

  /** A course with airborne manoeuvres. */
  export interface ICourse extends Omit<
    AutoMovieEngineMotionFlight.IProps,
    "legs"
  > {
    /** Legs in the air, in order. */
    legs: readonly Extract<
      AutoMovieEngineMotionFlight.ILeg,
      { type: "climb" | "turn" | "loop" | "roll" }
    >[];
  }

  /** A bird and the flight course its body follows. */
  export interface IFlight<Link extends string> extends IBindWings<Link> {
    /** The authored start, manoeuvres and limits. */
    course: ICourse;
  }

  /** A rig or binding that cannot show the prepared wing motion. */
  export interface IJointError extends IAutoMovieConstraintError {
    /** Distinguishes wing binding refusals from wing and course refusals. */
    readonly cause: "wing-joint";

    /** The faulty rig or binding field. */
    readonly axis: string;

    /** The allowed range, when the refusal concerns hinge travel. */
    readonly feasible: IAutoMovieErrorRange | null;
  }

  /** A named hinge, wing stroke or wingbeat clock finding. */
  export type IBindingError =
    | IAutoMovieEngineKernelError<AutoMovieEngineMotionWing.RefusalKind | "end">
    | IJointError;

  /** An admitted wing plan or an attempted course with the wings at rest. */
  export type IBindingResult<Link extends string> = IAutoMovieResult<
    IAutoMovieMotionEntityPlan<Link>,
    IBindingError,
    IAutoMovieMotionEntityPlan<Link> | null
  >;

  /** A finding from the course, the wing stroke, or its binding. */
  export type IFlightError =
    | IBindingError
    | IAutoMovieEngineKernelError<AutoMovieEngineMotionFlight.RefusalKind>;

  /** The attempted bird flight and its course or wing findings. */
  export type IFlightResult<Link extends string> = IAutoMovieResult<
    IAutoMovieMotionEntityPlan<Link>,
    IFlightError,
    IAutoMovieMotionEntityPlan<Link> | null
  >;

  /**
   * Walk with alternating planted feet.
   *
   * Supply planting effectors `leftFoot` and `rightFoot` and measured gait
   * rows with at least half a stride of bearing. The right foot lands half a
   * stride after the left. The action emits contact cues and rests the wings.
   *
   * @param props The bird, walking measurements and prepared ground course.
   * @returns The posed walk and its footfalls or the legged refusal.
   * @see AutoMovieMotionLegged.move
   * @see https://doi.org/10.1111/j.1469-7998.1991.tb04794.x Gatesy and Biewener's measured avian stride and duty factors.
   */
  export function walk<Link extends string>(
    props: IWalk<Link>,
  ): IAutoMovieMotionLegged.IMoveResult<"walk", WalkFoot, Link> {
    return walkImplementation<Link>(props);
  }

  /**
   * Bind wing motion to a prepared course.
   *
   * The course supplies root placement, rates and cues. Wing time starts at
   * the course's first second and holds the endpoint poses outside it.
   * Continuous `flap` emits `wingbeat`; `glide` and `soar` keep the wings
   * spread. The full stroke must fit every binding's range. A `wing-joint`
   * refusal names an inadmissible rig, a missing or shared hinge, a coupled or
   * interlocked binding, or a fold without tuck travel or on the wrong
   * shoulder.
   *
   * Link binding follows three.js PropertyBinding
   * (`55ac1a2b1c21705e768cac2d0542f48d7e69bd32`,
   * `src/animation/PropertyBinding.js:277`); its bird example keeps the wing
   * animation apart from the body path
   * (`examples/webgl_gpgpu_birds_gltf.html:235`).
   *
   * @param props The entity, wing law and rig links.
   * @param course The prepared course on the film clock.
   * @returns The bound entity plan, or findings on the wing law and binding.
   *   An admitted rig can display the course with its wings at rest when the
   *   stroke cannot be bound.
   */
  export function bindWings<Link extends string>(
    props: IBindWings<Link>,
    course: AutoMovieEngineMotionFlight.IPlan,
  ): IBindingResult<Link> {
    return bindWingsImplementation<Link>(props, course);
  }

  /**
   * Fly along a prescribed course.
   *
   * To soar, supply climbing or banked legs and the `soar` wing mode.
   * Include any updraft climb in the course.
   *
   * @param props The bird, its wing motion and the course.
   * @returns The admitted or attempted pose plan and any course or wing findings.
   *   The value is null when the rig itself cannot display a pose.
   * @see https://doi.org/10.1242/jeb.150.1.171 for harmonic stroke.
   * @see https://doi.org/10.1242/jeb.000273 for intermittent timing.
   */
  export function flight<Link extends string>(
    props: IFlight<Link>,
  ): IFlightResult<Link> {
    return flightImplementation<Link>(props);
  }
}
