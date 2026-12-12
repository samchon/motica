import type { IAutoMovieMotionVehicle } from "../motion/IAutoMovieMotionVehicle";
import type { IAutoMovieVehicle } from "./IAutoMovieVehicle";

/** A single-track vehicle that leans into its turns. */
export interface IAutoMovieVehicleTwoWheel<Link extends string = string> {
  /** Selects a single-track vehicle that leans into its turns. */
  type: "two-wheel";

  /**
   * Distance between the tyre contacts, metres; positive.
   *
   * @exclusiveMinimum 0
   */
  wheelbase: number;

  /**
   * Distance from the root back to the rear tyre's contact, metres;
   * nonnegative.
   *
   * @minimum 0
   */
  rear: number;

  /**
   * The steering head's caster angle from vertical, degrees, in `[0, 90)`.
   *
   * @minimum 0
   * @exclusiveMaximum 90
   */
  caster: number;

  /**
   * The fork's revolute link, a positive value turning left; a fork that does
   * not turn when absent.
   */
  fork?: Link;

  /**
   * The greatest lean, degrees from upright; positive. A trajectory whose steady
   * lean needs more at its speed is refused.
   */
  lean: number;

  /** The tyre profile the lean corrects for; a knife-edge tyre when absent. */
  tyre?: IAutoMovieMotionVehicle.ITyre;

  /**
   * The height of the vehicle and rider's centre of mass above the ground,
   * metres; positive. With it the fork follows the curvature of the tyres'
   * contact path, `κ − h φ'' / (v² cos φ)`, which a leaning single-track
   * vehicle needs to roll into its lean (Cossalter, Motorcycle Dynamics,
   * 2006, chapter 1), so the fork turns briefly against a bend's entry: the
   * countersteer. Without it the fork follows the path's curvature.
   */
  height?: number;

  /** The road wheels. */
  wheels: IAutoMovieVehicle.IWheel<Link>[];

  /** The pedalled drive; unpowered or motor-driven when absent. */
  chain?: IAutoMovieVehicle.IChain<Link>;
}
