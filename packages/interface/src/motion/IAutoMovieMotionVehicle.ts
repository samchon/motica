import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";

/**
 * Data contracts of vehicle kinematics: Ackermann steering, wheel path rates,
 * two-wheeler lean and fork steer, and a towed axle's tractrix.
 *
 * `AutoMovieEngineMotionVehicle` reads them. Every quantity is in the vehicle's
 * frame, `+Z` forward, `+Y` up and `+X` to the left. Curvatures are signed
 * inverse metres, positive turning left; angles are degrees.
 */
export namespace IAutoMovieMotionVehicle {
  /** A four-wheeled vehicle's steering geometry on a curve. */
  export interface IAckermann {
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
     * Distance from the point that follows the trajectory back to the rear axle,
     * metres; nonnegative. Half the wheelbase for a body centred between its
     * axles.
     */
    rear: number;

    /** The trajectory point's path curvature, inverse metres, positive turning left. */
    curvature: number;

    /**
     * Whether the vehicle travels backward along the trajectory; the same bend
     * then needs the wheels turned the other way. Forward when absent.
     */
    reverse?: boolean;
  }

  /** Road-wheel steer angles. */
  export interface ISteer {
    /** The left front wheel, degrees, positive turning left. */
    left: number;

    /** The right front wheel, degrees, positive turning left. */
    right: number;

    /**
     * The bicycle model's single front wheel at the axle's centre, degrees,
     * positive turning left: the angle a steering column's ratio multiplies.
     */
    mean: number;

    /** The rear axle centre's turning radius, metres; `Infinity` on a straight. */
    radius: number;
  }

  /** A wheel's path rate. */
  export interface IWheel {
    /**
     * Distance from the trajectory point back to the rear axle, metres; nonnegative.
     *
     * @minimum 0
     */
    rear: number;

    /** The trajectory point's path curvature, inverse metres, positive turning left. */
    curvature: number;

    /**
     * The wheel's ground contact in the vehicle's frame relative to the trajectory
     * point, metres; its height is ignored.
     */
    position: IAutoMovieVector3;
  }

  /** A two-wheeler's tyre profile for the lean correction. */
  export interface ITyre {
    /**
     * The radius of the tyre's cross-section crown, metres; nonnegative.
     *
     * @minimum 0
     */
    crown: number;

    /** The centre of mass's height above the ground upright, metres; above `crown`. */
    height: number;
  }

  /** A two-wheeler in a steady turn. */
  export interface ILean {
    /** Speed, metres per second. */
    speed: number;

    /** Path curvature, inverse metres, positive turning left. */
    curvature: number;

    /** The tyre profile; a knife-edge tyre when absent. */
    tyre?: ITyre;
  }

  /** A two-wheeler's front fork on a curve. */
  export interface IFork {
    /**
     * Distance between the tyre contacts, metres; positive.
     *
     * @exclusiveMinimum 0
     */
    wheelbase: number;

    /**
     * The steering head's caster angle from vertical, degrees, in `[0, 90)`.
     *
     * @minimum 0
     * @exclusiveMaximum 90
     */
    caster: number;

    /** Path curvature, inverse metres, positive turning left. */
    curvature: number;

    /** The lean, degrees, positive toward the left; upright when absent. */
    lean?: number;
  }

  /** A towed axle behind a hitch moving along a straight or an arc. */
  export interface ITow {
    /**
     * Distance from the hitch back to the towed axle, metres; positive.
     *
     * @exclusiveMinimum 0
     */
    drawbar: number;

    /**
     * The hitch angle at the start, degrees: the hitch's direction of travel
     * minus the drawbar's heading toward the hitch, positive when the axle
     * trails to the hitch path's right.
     */
    angle: number;

    /** The hitch path's curvature, inverse metres, positive turning left. */
    curvature: number;

    /** The hitch's signed path length from the start, metres; negative backs up. */
    distance: number;
  }
}
