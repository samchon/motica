import type { IAutoMovieVehicle } from "./IAutoMovieVehicle";

/** A four-wheeled vehicle steered by Ackermann geometry. */
export interface IAutoMovieVehicleAckermann<Link extends string = string> {
  /** Selects a four-wheeled vehicle steered by Ackermann geometry. */
  type: "ackermann";

  /**
   * Distance between the axles, metres; positive.
   *
   * @exclusiveMinimum 0
   */
  wheelbase: number;

  /**
   * Distance between the steered wheels' kingpins, metres; nonnegative.
   *
   * @minimum 0
   */
  track: number;

  /**
   * Distance from the root back to the rear axle, metres; nonnegative. Half
   * the wheelbase for a root centred between the axles.
   */
  rear: number;

  /**
   * The steering column's revolute link, a positive value turning left: its
   * value is `ratio` times the bicycle model's mean road-wheel angle.
   */
  column: Link;

  /**
   * Column degrees per road-wheel degree; positive.
   *
   * @exclusiveMinimum 0
   */
  ratio: number;

  /**
   * The column's lock, degrees to either side of straight; positive. A trajectory
   * that needs more is refused.
   */
  lock: number;

  /** The road wheels. */
  wheels: IAutoMovieVehicle.IWheel<Link>[];

  /** The sprung body's modes; a rigid body when absent. */
  suspension?: IAutoMovieVehicle.ISuspension;

  /**
   * The road load that slows the vehicle when the driver lifts off, so the
   * accelerator stays pressed to hold a speed; none when absent.
   */
  resistance?: IAutoMovieVehicle.IResistance;

  /** The accelerator pedal; none when absent. */
  accelerator?: IAutoMovieVehicle.IPedal<Link>;

  /** The brake pedal; none when absent. */
  brake?: IAutoMovieVehicle.IPedal<Link>;
}
