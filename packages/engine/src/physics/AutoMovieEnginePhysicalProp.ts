import { admitKernelResult } from "../internal/validation-shared/admitKernelResult";
import type { IAutoMovieEngineKernelError } from "../motion/IAutoMovieEngineKernelError";
import type {
  IAutoMovieResult,
  IAutoMovieMotionTrajectoryInterval,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieTrajectoryIntegrationError,
  IAutoMovieVector3,
} from "@automovie/interface";

import { preparePhysicalPropFlutter } from "../internal/physical-prop/preparePhysicalPropFlutter";
import { preparePhysicalPropRoll } from "../internal/physical-prop/preparePhysicalPropRoll";
import { preparePhysicalPropSlide } from "../internal/physical-prop/preparePhysicalPropSlide";
import { preparePhysicalPropSpinDown } from "../internal/physical-prop/preparePhysicalPropSpinDown";
import type { IAutoMovieEngineMotionPlan } from "../motion/IAutoMovieEngineMotionPlan";

/**
 * A loose prop rolling, sliding, spinning down or fluttering to the ground.
 *
 * Use it for balls, barrels, wheels, dice, coins, leaves and paper. For flight
 * and bounces use `AutoMovieEngineMotionBallistic`.
 *
 * Skill and seed change nothing here.
 */
export namespace AutoMovieEnginePhysicalProp {
  /** A plane a prop moves on. */
  export interface ISurface {
    /** A point of it, world metres. */
    point: IAutoMovieVector3;

    /** Its outward normal, any nonzero length. */
    normal: IAutoMovieVector3;

    /** The sliding friction, dimensionless, not negative. */
    friction: number;

    /**
     * Rolling resistance torque over the normal force times radius, nonnegative.
     *
     * @minimum 0
     */
    resistance: number;
  }

  /** A round prop rolling. */
  export interface IRoll {
    /**
     * Its radius, metres, positive.
     *
     * @exclusiveMinimum 0
     */
    radius: number;

    /**
     * Its moment of inertia over mass times radius squared, positive.
     *
     * @exclusiveMinimum 0
     */
    gyration: number;

    /**
     * A wheel's local axle for straight travel; absent for a ball.
     *
     * Place the axle in the support plane.
     */
    axis?: IAutoMovieVector3;

    /** Its centre's frame at the start, world metres. */
    from: IAutoMovieRigidTransform;

    /** Its centre's velocity, metres per second. */
    velocity: IAutoMovieVector3;

    /** World angular velocity in rad/s. Omit it to start with zero contact slip. */
    spin?: IAutoMovieVector3;

    /** The surface. */
    surface: ISurface;

    /** The film second it starts. */
    start: number;

    /** Finite final film second, strictly after `start`. */
    end: number;
  }

  /** A planned roll. */
  export interface IRollPlan extends IAutoMovieEngineMotionPlan {
    /** First no-slip second, or `Infinity` if no transition occurs in the window. */
    rolling: number;

    /** First permanent rest second, or `Infinity` while movement continues. */
    rest: number;
  }

  /** A prop sliding without turning. */
  export interface ISlide {
    /** Its world frame at release, with position in metres. */
    from: IAutoMovieRigidTransform;

    /** Its velocity, metres per second, along the surface. */
    velocity: IAutoMovieVector3;

    /** The support plane, with an upward normal of any nonzero length. */
    surface: ISurface;

    /** The film second it starts. */
    start: number;

    /** The requested last film second, strictly after `start`. */
    end: number;
  }

  /** A planned slide. */
  export interface ISlidePlan extends IAutoMovieEngineMotionPlan {
    /** The permanent rest second on the film clock, or `Infinity` for continuing motion. */
    rest: number;

    /** The zero-speed second on a straight uphill slide that turns downhill within the window. */
    turn?: number;

    /**
     * Read an integrated transverse slide's Hermite interval at a time.
     *
     * Times are seconds since release. States hold world position then
     * velocity; derivatives velocity then acceleration, with the moving rates
     * kept. Each read owns its arrays. Closed-form slides omit this reader.
     */
    interval?: (t: number) => IAutoMovieMotionTrajectoryInterval;
  }

  /** A coin or disc spinning down on its rim. */
  export interface ISpinDown {
    /**
     * Its radius, metres, positive.
     *
     * @exclusiveMinimum 0
     */
    radius: number;

    /**
     * Its thickness, metres, positive.
     *
     * @exclusiveMinimum 0
     */
    thickness: number;

    /**
     * Its mass, kilograms, positive.
     *
     * @exclusiveMinimum 0
     */
    mass: number;

    /**
     * Initial angle of the face to the support, from 0 to below 90 degrees.
     *
     * @minimum 0
     * @exclusiveMaximum 90
     */
    tilt: number;

    /** The point it spins over, world metres, on the surface. */
    point: IAutoMovieVector3;

    /** The surface. */
    surface: ISurface;

    /** The film second it starts. */
    start: number;

    /** Air viscosity in Pa·s, default 1.81e-5, or zero for persistent precession. */
    viscosity?: number;
  }

  /** A planned spin-down. */
  export interface ISpinDownPlan extends IAutoMovieEngineMotionPlan {
    /** The film second it lies flat, or `Infinity` for persistent precession. */
    flat: number;

    /** The contact point's revolutions per second around the centre, in hertz. */
    rate: (t: number) => number;
  }

  /** A thin plate falling through air. */
  export interface IFlutter {
    /**
     * Its chord, metres, positive.
     *
     * @exclusiveMinimum 0
     */
    chord: number;

    /** Its thickness in metres, positive and smaller than its chord. */
    thickness: number;

    /** Its density in kg/m³, greater than standard air density. */
    density: number;

    /** Its release frame. +X is the chord, +Y is face normal, and +Z is horizontal. */
    from: IAutoMovieRigidTransform;

    /** Its velocity at the drop, metres per second. */
    velocity: IAutoMovieVector3;

    /** Its turning speed at the drop, degrees per second about its +Z. */
    spin: number;

    /** The film second it is dropped. */
    start: number;

    /** The ground's height, world metres. */
    ground: number;

    /** Pure wind callback in world m/s, used while preparing the fall. */
    wind?: (point: IAutoMovieVector3, t: number) => IAutoMovieVector3;
  }

  /** A planned fall. */
  export interface IFlutterPlan extends IAutoMovieEngineMotionPlan {
    /** The drop came to ground. */
    type: "landed";
    /** Visible pitch in the prepared fall: steady, swinging, turning, or mixed. */
    regime: "steady" | "flutter" | "tumble" | "chaotic";

    /** The film second it meets the ground. */
    landing: number;

    /** Its attitude on the ground. */
    rest: IAutoMovieQuaternion;
  }

  /** The playable part of a drop whose landing could not be established. */
  export interface IFlutterPreview extends IAutoMovieEngineMotionPlan {
    /** The available motion ends without a confirmed landing. */
    type: "partial";
  }

  /** A landed drop or playable motion through the available solve window. */
  export type IFlutterResult = IAutoMovieResult<IFlutterPlan, IAutoMovieEngineKernelError<RefusalKind>, IFlutterPreview>;

  /** The failed prop or slide clock condition. */
  export type RefusalKind =
    | "size"
    | "surface"
    | "apart"
    | "leaving"
    | "tilt"
    | "ground"
    | "interval";

  /**
   * Roll a ball, a barrel or a wheel over a plane, skidding first if needed.
   *
   * Start one radius above the support and give a tangential velocity. The
   * kernel projects gaps and normal drift within 1 mm onto the support.
   * Coulomb friction reduces slip before the `rolling` instant. Rolling then
   * has zero contact speed and can end early at permanent rest. A ball's spin
   * about the support normal is conserved.
   *
   * Follows bullet3 d3afe76,
   * `examples/RollingFrictionDemo/RollingFrictionDemo.cpp` (zlib) and
   * JoltPhysics 7f019b7, `Samples/Tests/General/FrictionTest.cpp` (MIT).
   *
   * @param props The prop, its start and the surface.
   * @returns The roll, or a refusal for size, interval, support, contact gap,
   *   departing velocity, axle alignment, or insufficient rolling traction.
   */
  export function roll(
    props: IRoll,
  ): IAutoMovieResult<
    IRollPlan,
    IAutoMovieEngineKernelError<RefusalKind> | IAutoMovieTrajectoryIntegrationError,
    IRollPlan | null
  > {
    const result = preparePhysicalPropRoll(props);
    return !result.success && "errors" in result ? result : admitKernelResult(result);
  }

  /**
   * Slide a prop along an upward plane while holding its attitude.
   *
   * Permanent rest sets the plan's end and emits one `rest` instant. That
   * may place the end beyond the requested window. A continuing slide ends
   * at the supplied second. The reader holds the endpoint frames with zero
   * velocity and acceleration, including at the endpoints. The integrated
   * transverse branch also exposes its retained moving Hermite intervals.
   *
   * Follows Aghamohammadi and Aghamohammadi, arXiv:1106.2247v1, equations
   * (1) and (20). JoltPhysics 7f019b7, `Samples/Tests/General/FrictionTest.cpp`
   * (MIT), demonstrates sliding bodies at different coefficients.
   *
   * @param props The release frame, world velocity, plane and film interval.
   * @returns The prepared slide, including the time of a straight uphill
   *   reversal in the window, or the failed admission condition. `interval`
   *   identifies an `end` at or before `start`. `surface` identifies negative
   *   `surface.friction` or a `surface.normal` that lacks upward support.
   *   `leaving` identifies a normal `velocity` component whose travel over the
   *   requested window exceeds 1 mm. An admitted component is projected out.
   */
  export function slide(
    props: AutoMovieEnginePhysicalProp.ISlide,
  ): IAutoMovieResult<ISlidePlan, IAutoMovieEngineKernelError<RefusalKind>, null> {
    return admitKernelResult(preparePhysicalPropSlide(props));
  }

  /**
   * Spin a disc down on its rim with accelerating contact precession.
   *
   * +Y is the disc axis. Moffatt's small-angle model evolves the tilt and
   * contact phase until the rim loses support, then places the disc flat at
   * the `flat` instant. Zero initial tilt starts flat. The level support's
   * height may differ from the spin point's height by up to 1 mm.
   *
   * Follows Moffatt 2000, "Euler's disk and its finite-time singularity",
   * Nature 404:833.
   *
   * @param props The disc and its tilt.
   * @returns The spin-down, or a refusal for size, viscosity, tilt, an
   *   inclined support, or a spin point outside the support plane.
   */
  export function spinDown(
    props: ISpinDown,
  ): IAutoMovieResult<ISpinDownPlan, IAutoMovieEngineKernelError<RefusalKind>, null> {
    return admitKernelResult(preparePhysicalPropSpinDown(props));
  }

  /**
   * Drop a leaf, card or sheet of paper that swings or tumbles as it falls.
   *
   * The planar air model rotates around the local +Z span. A span within
   * 0.5 degrees of horizontal is aligned with the horizontal plane.
   * A spanwise release speed coasts freely. The first touch of the cross
   * section emits `landing` and settles the plate onto its nearest broad face.
   * The regime describes the pitch observed before landing.
   *
   * Follows Andersen, Pesavento and Wang 2005, "Unsteady aerodynamics of
   * fluttering and tumbling plates", J. Fluid Mech. 541:65.
   *
   * @param props The plate and its drop.
   * @returns The fall, or a refusal for size, span tilt, initial ground
   *   contact, or failure to land within the solve window under the wind.
   */
  export function flutter(
    props: IFlutter,
  ): IFlutterResult {
    return preparePhysicalPropFlutter(props);
  }
}
